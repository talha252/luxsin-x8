// Transport fixtures. The only sockets are ephemeral IPv4 loopback listeners.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {listen} from '../mcp/http.mjs';

const rpc=(method,params={},id=1)=>({jsonrpc:'2.0',method,params,id});
const init=rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const design={name:'x8_design_eq',arguments:{device:'t5',intents:['vocal_up','bass_down'],intensity:2}};
const defaults={'Content-Type':'application/json','Accept':'application/json, text/event-stream'};
async function local(publicOrigin,run) {
  const server=listen({port:0,publicOrigin});
  try {
    await once(server,'listening');
    const {address:host,port}=server.address();
    assert.equal(host,'127.0.0.1');
    const send=(body=init,headers={},method='POST',path='/mcp')=>new Promise((resolve,reject)=>{
      const req=request({host,port,agent:false,headers:{...defaults,...headers},method,path},res=>{
        let text='';
        res.setEncoding('utf8');
        res.on('data',part=>{text+=part;});
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));
        res.on('error',reject);
      });
      req.on('error',reject);
      if (Array.isArray(body)) {
        for(const chunk of body) req.write(chunk);
        req.end();
      } else req.end(typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body));
    });
    await run(send,'http://'+host+':'+port);
  } finally { server.close(); server.closeAllConnections(); }
}

for(const publicOrigin of ['http://eq.example','https://eq.example/mcp','https://user@eq.example'])
  assert.throws(()=>listen({port:0,publicOrigin}));
await local(undefined,async(send,origin)=>{
  const res=await send(init,{Origin:origin});
  assert.equal(res.status,200);
  assert.equal(res.headers['content-type'],'application/json');
  assert.equal(res.headers['mcp-session-id'],undefined);
  assert.equal(res.headers['cache-control'],'no-store');
  assert.equal(JSON.parse(res.text).result.protocolVersion,'2025-11-25');
  assert.equal((await send()).status,200); // second client, separate initialization
  for(const body of [{jsonrpc:'2.0',method:'notifications/initialized'}, {jsonrpc:'2.0',id:1,result:{}}]){
    const r=await send(body);
    assert.equal(r.status,202); assert.equal(r.text,'');
  }
  const tools=JSON.parse((await send(rpc('tools/list'),{'MCP-Protocol-Version':'2025-06-18'})).text).result.tools;
  assert.deepEqual(tools.map(t=>t.name).sort(),['x8_design_eq','x8_list_profiles','x8_request_eq']);
  assert(tools.every(t=>t.annotations.readOnlyHint && !t.annotations.openWorldHint));
  const draft=JSON.parse((await send(rpc('tools/call',design,'a'))).text);
  assert.equal(draft.id,'a');
  assert.equal(draft.result.structuredContent.recipe,'X8EQ1 t5 2 vocal_up bass_down');
  for (const [code,...args] of [
    [405,'',{},'GET'],[405,'',{},'DELETE'],[404,init,{},'POST','/mcp?host=x8'],
    [403,init,{Origin:'null'}],[403,init,{Origin:'https://example.invalid'}],
    [403,init,{Host:'example.invalid','X-Forwarded-Host':new URL(origin).host}],
    [400,init,{'MCP-Protocol-Version':'invalid'}],[404,init,{'MCP-Session-Id':'stale'}],
    [406,init,{Accept:'application/json'}],[406,init,{Accept:'application/json, text/event-stream;q=0'}],
    [415,init,{'Content-Type':'text/plain'}],[415,init,{'Content-Encoding':'gzip'}],
    [413,'x'.repeat(16385)],[413,['x'.repeat(8192),'x'.repeat(8193)]],
    [400,'[]'],[400,'{"bad"'],[400,Buffer.from([0xff])],[400,{jsonrpc:'2.0',id:2}]
  ]) assert.equal((await send(...args)).status,code);
  assert.equal((await send()).status,200);
});
await local('https://eq.example',async send=>{
  assert.equal((await send()).status,403);
  assert.equal((await send(init,{Host:'eq.example',Origin:'http://eq.example'})).status,403);
  assert.equal((await send(init,{Host:'eq.example',Origin:'https://eq.example'})).status,200);
  assert.equal((await send(init,{Host:'eq.example'})).status,200);
});
console.log('PASS  Loopback MCP HTTP, 3 read-only tools, draft, proxy origin, framing, size and method checks.');
