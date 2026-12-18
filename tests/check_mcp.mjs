// A stdio client fixture. Run the shipped process with real newline-delimited JSON-RPC.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const server=fileURLToPath(new URL('../mcp/server.mjs',import.meta.url));
const scope={window:{}};
runInNewContext(readFileSync(new URL('../android/assets/profiles.js',import.meta.url),'utf8'),scope);
const profiles=JSON.parse(JSON.stringify(scope.window.X8Profiles));
function exchange(lines) {
  const input=lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n';
  const proc=spawnSync(process.execPath,[server],{input,encoding:'utf8',timeout:10000});
  assert.equal(proc.status,0,proc.error?.message||proc.stderr);
  assert.equal(proc.stderr,'');
  return proc.stdout.trimEnd().split('\n').map(s=>{
    const msg=JSON.parse(s);
    assert.equal(msg.jsonrpc,'2.0');
    assert.notEqual(!!msg.result,!!msg.error);
    return msg;
  });
}
const request=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=protocolVersion=>request('init','initialize',{
  capabilities:{},protocolVersion,clientInfo:{name:'x8-client-fixture',version:'1'}
});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const invoke=(id,name,args)=>request(id,'tools/call',{name,arguments:args});
const draft={device:'t5',intents:['vocal_up','bass_down'],intensity:2};
const byText=(id,text)=>invoke(id,'x8_request_eq',{device:'t5',intensity:2,text});
const badArgs=[
  {...draft,device:'x8'}, {...draft,intensity:'2'}, {...draft,intensity:4},
  {...draft,intensity:0}, {...draft,intents:['vocal_up','vocal_up']}, {...draft,intents:[]},
  {...draft,intents:['vocal_up','bass_down','treble_down','sibilance_down','warmth_down']},
  {...draft,intents:['treble_up','sibilance_down']},
  ...['bass','vocal','warmth','treble'].map(x=>({...draft,intents:[x+'_up',x+'_down']})),
  {...draft,intents:['unmute']}, {...draft,host:'10.0.0.1'}, {...draft,apply:true}, null
];
const frames=[
  request(0,'tools/list'),init('2025-11-25'),request(1,'tools/list'),ready,
  request(2,'ping'),request(3,'tools/list'),invoke(4,'x8_list_profiles',{}),
  invoke(5,'x8_design_eq',draft),
  byText(6,'Clearer vocals and less bass masking'), byText(7,'Daha net vokal, daha az bas'),
  invoke(8,'x8_design_eq',{device:'lyd5',intents:['bass_down'],intensity:1}),
  invoke(9,'x8_set_volume',{}), request(10,'resources/read'),
  byText(11,'a'.repeat(321)),byText(12,'\n'),byText(13,''),
  invoke(14,'x8_list_profiles',{apply:true}),
  ...['\u0085','\u2028','\u2029'].map((sep,i)=>byText(15+i,'Clearer vocals'+sep+'less bass masking')),
  ...badArgs.map((x,i)=>invoke(20+i,'x8_design_eq',x)),
  {jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:4}}
];
const replies=exchange(frames);
assert.deepEqual(replies.map(x=>x.id),frames.filter(x=>x.id!==undefined).map(x=>x.id));
const lookup=id=>replies.find(x=>x.id===id);
const value=id=>{
  const r=lookup(id).result;
  assert(!r.isError,JSON.stringify(r.content));
  assert.equal(r.content[0].type,'text');
  assert.deepEqual(JSON.parse(r.content.at(-1).text),r.structuredContent);
  if(r.structuredContent.recipe)assert.equal(r.content[0].text,r.structuredContent.recipe);
  return r.structuredContent;
};
assert.equal(lookup(0).error.code,-32002);
assert.equal(lookup(1).error.code,-32002);
assert.deepEqual(lookup(2).result,{});
assert.equal(lookup('init').result.protocolVersion,'2025-11-25');
assert.deepEqual(lookup('init').result.capabilities,{tools:{listChanged:false}});
const tools=lookup(3).result.tools;
assert.deepEqual(tools.map(t=>t.name),['x8_list_profiles','x8_design_eq','x8_request_eq']);
for (const tool of tools) {
  assert.equal(tool.inputSchema.additionalProperties,false);
  assert(tool.annotations.readOnlyHint&&!tool.annotations.openWorldHint);
}
assert.deepEqual(value(4).profiles,profiles);
const target=value(5);
assert.equal(target.recipe,'X8EQ1 t5 2 vocal_up bass_down');
assert.deepEqual(target.preset.filters,profiles[0].filters);
assert.equal(target.preset.preamp,profiles[0].preamp);
assert.equal(target.batch.trim().split('\n').length,11);
assert(target.peakDb<0&&target.headroomDb>0);
for(const i of [6,7]) {
  assert.deepEqual(value(i).preset.filters,target.preset.filters);
  assert.deepEqual([...value(i).intents].sort(),[...draft.intents].sort());
}
assert.equal(value(8).recipe,'X8EQ1 lyd5 1 bass_down');
assert.equal(lookup(9).error.code,-32602);
assert.equal(lookup(10).error.code,-32601);
for (const msg of replies.filter(x=>typeof x.id==='number'&&x.id>=11)) {
  assert.equal(msg.result.isError,true);
  assert(!msg.result.structuredContent);
  assert(!JSON.stringify(msg).includes('10.0.0.1'));
}
const [bad,over,initReply,pong]=exchange(['{',' '.repeat(66000),init('unknown'),ready,request('ok','ping')]);
assert.equal(bad.error.code,-32700);
assert.equal(over.error.code,-32600);
assert.equal(initReply.result.protocolVersion,'2025-11-25');
assert.equal(pong.id,'ok');
assert.equal(exchange([init('2025-06-18'),ready])[0].result.protocolVersion,'2025-06-18');
console.log('PASS  MCP stdio handshake, three local tools, six profiles, T5/LYD 5 recipes, English/Turkish parity, input validation and framing');
