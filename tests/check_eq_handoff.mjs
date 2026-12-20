// Round-trip Studio text through the shipped MCP handler. No credentials,
// clipboard, microphone, network or X8 connection are needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {createHandler} from '../mcp/handler.mjs';

const context=createContext({window:{}});
for(const name of ['eq','profiles','designer','curve-editor','eq-handoff']){
  const file=new URL('../android/assets/'+name+'.js',import.meta.url);
  runInContext(readFileSync(file,'utf8'),context,{filename:name+'.js'});
}
const {X8EQHandoff:H, X8Designer:D}=context.window;
const denied=()=>{throw Error('Unexpected device or clipboard access');};
Object.defineProperty(context.window,'X8',{get:denied});
context.fetch=denied;
context.navigator={get clipboard(){return denied();}};
const plain=value=>JSON.parse(JSON.stringify(value));
const draft={name:'Private name',preamp:-2.5,serial:'Private serial',filters:[
  {type:4,fc:150,gain:-1.4,q:.8,note:'Private notes'},
  {type:6,fc:12000,gain:1.5,q:.71,off:true,action:'volume=200'}
]};
const request={device:'t5',doc:draft,lang:'en',rate:44100,wish:'Softer highs',
  ip:'192.168.1.20',votes:['warmth_up'],address:'Private address'};
const start=structuredClone(request);
const prompt=H.prompt(request);
assert.deepEqual(request,start);
assert.ok(prompt.startsWith('X8 EQ Studio · ChatGPT\nBeyerdynamic T5 (3rd gen) · PCM 44100 Hz · Preamp -2.5 dB\n'));
assert.match(prompt,/PEAK 150 Hz -1.4 dB Q 0.8\nHIGH_SHELF 12000 Hz 1.5 dB Q 0.71 OFF\nMy wish · Softer highs\n/);
assert.ok(prompt.includes('x8_design_eq'));
assert.ok(prompt.endsWith('X8EQ1 t5 2 GOALS'));
assert.ok(prompt.includes(Object.keys(D.labels).join(' ')));
assert.doesNotMatch(prompt,/Private|192\.168|volume|serial|action|votes/);
const minimal={device:'t5',rate:44100,lang:'en',doc:{name:'Other',preamp:-2.5,
  filters:draft.filters.map(({type,fc,gain,q,off})=>({type,fc,gain,q,off}))},wish:'Softer highs'};
assert.equal(H.prompt(minimal),prompt);
const complex='Vokal öne çıksın.\nGitarlar öne gelmesin, davullar sertliğini korusun.';
const tr=H.prompt({...request,device:'lyd5',lang:'tr',rate:null,wish:complex,strength:1});
assert.ok(tr.includes('Dynaudio LYD 5 · REF 48000 Hz · Preamp -2.5 dB'));
assert.ok(tr.includes('İsteğim · '+complex.replace('\n',' ')));
assert.ok(tr.endsWith('X8EQ1 lyd5 1 GOALS'));
for(const lang of ['en','tr']){
  const filters=Array.from({length:10},()=>({type:6,fc:20000,gain:-14.9,q:.71,off:true}));
  const max=H.prompt({...request,doc:{...draft,filters},wish:'s'.repeat(320),lang,rate:192000});
  assert.ok(max.length<=1600);
  assert.equal((max.match(/HIGH_SHELF/g)||[]).length,10);
}
const reject=(fn,reason='invalid')=>assert.throws(fn,e=>e.message===reason);
for(const change of [{device:'constructor'},{device:'x8'},{rate:1000},{rate:Infinity},{rate:'44100'},
  {strength:4},{wish:'a'.repeat(321)},{wish:'softer\u202ehighs'},{doc:{...draft,preamp:1}},
  {doc:{...draft,filters:[{type:4,fc:'100 Hz',gain:2,q:1}]}},{doc:{...draft,filters:[]}}]){
  reject(()=>H.prompt({...request,...change}));
}
reject(()=>H.prompt({...request,wish:' '}),'unknown');
reject(()=>H.prompt({...request,wish:'',goals:['bass_up','bass_down']}),'conflict');

const handle=createHandler({stateless:true});
function exchange(name,args){
  const result=handle({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}).result;
  assert.equal(result.isError,false);
  assert.equal(result.content[0].text,result.structuredContent.recipe);
  return result.content[0].text;
}
for(const device of ['t5','lyd5'])for(const intensity of [1,2,3]){
  const intents=['vocal_up','bass_down'];
  const exported=H.prompt({...request,wish:'',device,strength:intensity,goals:intents});
  assert.ok(exported.includes('My wish · vocal_up bass_down\n'));
  assert.ok(exported.endsWith('X8EQ1 '+device+' '+intensity+' GOALS'));
  const reply=exchange('x8_design_eq',{device,intents,intensity});
  assert.deepEqual(plain(H.parse(reply+'\n',device)),{intents,intensity});
  reject(()=>H.parse(reply,device==='t5'?'lyd5':'t5'),'other');
  for(const text of ['Clearer vocals and less bass masking','Daha net vokal, daha az bas']){
    const response=exchange('x8_request_eq',{device,text,intensity});
    assert.deepEqual([...H.parse(response,device).intents].sort(),[...intents].sort());
  }
}
const valid='X8EQ1 t5 2 vocal_up';
for(const value of [null,{},[valid],valid+'\nvolume=200',valid+'\u2028',valid+';apply',
  'X8EQ1 t5 2 200Hz','X8EQ1 t5 2 bass_up bass_up','X8EQ1 t5 3 unmute',
  'X8EQ1 t5 1 __proto__',valid+' https://example.invalid',valid+' <script>',
  valid+'\n'+valid,'Here is the line\n'+valid,JSON.stringify({recipe:valid}),
  valid+' '.repeat(160),'X8EQ1 t5 2 vocal_up bass_down warmth_up punch_up treble_up']){
  reject(()=>H.parse(value,'t5'));
}
reject(()=>H.parse('X8EQ1 t5 2 treble_up sibilance_down','t5'),'conflict');
assert.deepEqual(request,start);
console.log('PASS  EN/TR Studio handoff, 18 MCP recipe round trips, draft privacy, profile binding and rejected commands');
