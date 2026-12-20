// Local tool process. Load only the same trusted, packaged EQ assets as Android.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const context = {window:{}};
for (const name of ['eq.js','profiles.js','intent.js','designer.js']) {
  const file = new URL('../android/assets/'+name, import.meta.url);
  runInNewContext(readFileSync(file,'utf8'),context,{filename:name});
}
const {X8Designer, X8Intent, X8Profiles} = context.window;

export const versions = ['2025-11-25','2025-06-18'];
const intents = Object.keys(X8Designer.labels);
const common = {
  device:{type:'string',enum:Object.keys(X8Designer.names),description:'Beyerdynamic T5 3rd Gen or Dynaudio LYD 5.'},
  intensity:{type:'integer',enum:[1,2,3],description:'1 Gentle, 2 Standard, 3 Strong.'}
};
function tool(name,description,properties) {
  return {name,description,
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
    inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}};
}
const tools = [
  tool('x8_list_profiles','List six bundled listening profiles. These are local examples. No live X8 settings are read.',{}),
  tool('x8_design_eq','Design a local EQ preview from tonal goals. For EQ Studio, consider the supplied draft but send only device, intensity and intents. Return just the recipe line. No device access.',{
    ...common,intents:{type:'array',items:{type:'string',enum:intents},minItems:1,maxItems:4,uniqueItems:true,
      description:'Avoid opposite goals or treble_up together with sibilance_down.'}
  }),
  tool('x8_request_eq','Interpret a short English or Turkish listening request with the Android classifier. Ask for clarification on ambiguity. Return the exact recipe. No device access.',{
    ...common,text:{type:'string',minLength:1,maxLength:320}
  })
];

const object = x => !!x && typeof x==='object' && !Array.isArray(x);
function ok(value) {
  const content=[{type:'text',text:JSON.stringify(value)}];
  if (value.recipe) content.unshift({type:'text',text:value.recipe});
  return {result:{content,structuredContent:value,isError:false}};
}
const rejected = text => ({result:{content:[{type:'text',text}],isError:true}});
const error = (code,message) => ({error:{code,message}});
const invalid = () => error(-32602,'Invalid parameters');
const conflict = list => list.some(k=>k.endsWith('_up')&&list.includes(k.replace('_up','_down'))) ||
  (list.includes('treble_up')&&list.includes('sibilance_down'));
function call(params) {
  const spec=tools.find(t=>t.name===params.name);
  if (!spec) return error(-32602,'Unknown EQ tool');
  const args=params.arguments===undefined?{}:params.arguments;
  const required=spec.inputSchema.required;
  if (!object(args) || Object.keys(args).length!==required.length || !required.every(k=>Object.hasOwn(args,k)))
    return rejected(required.length?'Supply only '+required.join(', ')+'.':'This tool takes no arguments.');
  if (spec.name==='x8_list_profiles') return ok({source:'Local listening profiles',profiles:X8Profiles});
  const {device,intensity,text}=args;
  if (!common.device.enum.includes(device)||!common.intensity.enum.includes(intensity))
    return rejected('Choose t5 or lyd5 and an integer intensity from 1 to 3.');
  let goals=args.intents;
  if (spec.name==='x8_request_eq') {
    if (typeof text!=='string'||!text.trim()||text.length>320||/[\x00-\x1f\x7f-\x9f\u2028\u2029]/u.test(text))
      return rejected('Use one short line of listening preferences, up to 320 characters.');
    const prediction=X8Intent.predict(text);
    if (prediction.error) return rejected('No clear EQ request. Ask which tonal change is wanted, then try x8_design_eq.');
    goals=prediction.intents;
  }
  if (!Array.isArray(goals)||goals.length<1||goals.length>4||new Set(goals).size!==goals.length||
      !goals.every(k=>intents.includes(k))||conflict(goals))
    return rejected('Choose one to four distinct compatible goals. Avoid opposite goals, or treble boost with de-essing.');
  let draft;
  try {
    draft=X8Designer.create(device,goals,intensity);
  } catch {
    return rejected('The designer could not combine those goals. Try fewer or milder changes.');
  }
  const {recipe,preset,peakDb,headroomDb,batch}=draft;
  return ok({device,intensity,intents:goals,recipe,preset,peakDb,headroomDb,batch,modelRateHz:48000,
    note:'Standalone preview including manual preamp. For an existing EQ Studio draft, paste only the recipe. The phone recalculates changes and headroom against that draft. No settings were changed.'});
}

// One lifecycle per stdio session. A stateless HTTP client can arrive after
// initialization without a server-side session stored by this process.
export function createHandler({stateless=false}={}) {
  let phase='new';
  function request(method,params) {
    if (method==='ping') return {result:{}};
    if (method==='initialize') {
      if (!stateless&&phase!=='new') return error(-32600,'Already initialized');
      if (typeof params.protocolVersion!=='string'||!object(params.capabilities)||
          !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')
        return invalid();
      phase='initializing';
      return {result:{
        protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:versions[0],
        capabilities:{tools:{listChanged:false}},
        serverInfo:{name:'x8-eq',version:'0.8.0'}
      }};
    }
    if (!stateless&&phase!=='ready') return error(-32002,'Initialize the session first');
    if (method==='tools/list') return params.cursor!=null?invalid():{result:{tools}};
    if (method==='tools/call') return typeof params.name==='string'?call(params):invalid();
    return error(-32601,'Method not found');
  }

  const envelope=(id,body)=>({jsonrpc:'2.0',id,...body});
  return function handle(message) {
    if (object(message)&&message.jsonrpc==='2.0'&&message.method===undefined&&
        Object.hasOwn(message,'id')&&('result' in message||'error' in message)) return;
    if (!object(message)||message.jsonrpc!=='2.0'||typeof message.method!=='string'||'result' in message||'error' in message)
      return envelope(null,error(-32600,'Invalid request'));
    if (!Object.hasOwn(message,'id')) {
      if (message.method==='notifications/initialized'&&phase==='initializing') phase='ready';
      return; // Never respond to a notification.
    }
    const {id,method,params={}}=message;
    if (typeof id!=='string'&&!Number.isSafeInteger(id)) return envelope(null,error(-32600,'Invalid ID'));
    if (!object(params)) return envelope(id,invalid());
    try { return envelope(id,request(method,params)); }
    catch { return envelope(id,error(-32603,'Internal EQ error')); }
  };
}
