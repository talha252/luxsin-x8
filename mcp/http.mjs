// Stateless Streamable HTTP adapter. The shared handler only computes EQ drafts.
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {createHandler, versions} from './handler.mjs';

const host='127.0.0.1', maxBytes=16 * 1024;
const decode=new TextDecoder('utf-8',{fatal:true});
const object=x=>x !== null && typeof x==='object' && !Array.isArray(x);
const error=(code,message)=>({jsonrpc:'2.0',id:null,error:{code,message}});

function accepts(header='') {
  const types=new Set();
  for (const media of header.toLowerCase().split(',')) {
    const [type,...params]=media.split(';').map(x=>x.trim());
    if (!params.some(p=>/^q\s*=\s*0(?:\.0*)?$/.test(p))) types.add(type);
  }
  return types.has('application/json') && types.has('text/event-stream');
}

function dispatch(handle,raw,send) {
  let msg;
  try {msg=JSON.parse(decode.decode(raw));}
  catch {return send(400,error(-32700,'Invalid JSON'));}
  if (!object(msg)||msg.jsonrpc!=='2.0') return send(400,error(-32600,'Invalid request'));
  // This server never solicits client actions. Acknowledge client responses
  // without treating them as requests or preserving any of their contents.
  if (!Object.hasOwn(msg,'method') && (typeof msg.id==='string'||Number.isSafeInteger(msg.id))
      && Object.hasOwn(msg,'result')!==Object.hasOwn(msg,'error')
      && (object(msg.result)||(Number.isSafeInteger(msg.error?.code)&&typeof msg.error?.message==='string')))
    return send(202);
  if (typeof msg.method!=='string' || Object.hasOwn(msg,'result') || Object.hasOwn(msg,'error'))
    return send(400,error(-32600,'Invalid request'));
  const reply=handle(msg);
  if (reply===undefined) return send(202);
  return send(reply.error?.code===-32600 ? 400 : 200,reply);
}

// A public origin only changes Host/Origin checks, never the TCP listener.
export function listen({port=8938,publicOrigin}={}) {
  if (!Number.isInteger(port)||port<0||port>65535) throw new Error('Invalid X8_MCP_PORT');
  const proxy=publicOrigin===undefined ? null : new URL(publicOrigin);
  if (proxy && (proxy.protocol!=='https:' || publicOrigin!==proxy.origin))
    throw new Error('X8_PUBLIC_ORIGIN must be an exact HTTPS origin without any path');
  const handle=createHandler({stateless:true});
  const server=createServer({requestTimeout:15000,headersTimeout:8000},(req,res)=>{
    const send=(status,body)=>{
      res.setHeader('Cache-Control','no-store');
      if (status===405) res.setHeader('Allow','POST');
      if (status>=400) res.setHeader('Connection','close');
      if (body) res.setHeader('Content-Type','application/json');
      res.writeHead(status);
      res.end(body?JSON.stringify(body):undefined);
    };
    const authority=proxy?.host ?? host+':'+req.socket.localPort;
    const origin=proxy?.origin ?? 'http://'+authority;
    const h=req.headers;
    if (req.headersDistinct.host?.length!==1 || h.host!==authority ||
        (h.origin!==undefined && (req.headersDistinct.origin.length!==1 || h.origin!==origin)))
      return send(403);
    if (req.url!=='/mcp') return send(404);
    const version=h['mcp-protocol-version'];
    if (version!==undefined && !versions.includes(version)) return send(400);
    // One JSON response per call. GET streams and session deletion are optional.
    if (req.method!=='POST') return send(405);
    if (h['mcp-session-id']!==undefined) return send(404);
    if (!accepts(h.accept)) return send(406);
    if (req.headersDistinct['content-type']?.length!==1 ||
        !/^application\/json(?:\s*;\s*charset\s*=\s*(?:"utf-8"|utf-8))?$/i.test(h['content-type']) ||
        (h['content-encoding']!==undefined && h['content-encoding']!=='identity')) return send(415);
    if (Number(h['content-length'])>maxBytes) return send(413);
    const chunks=[];
    let size=0;
    req.on('error',()=>res.destroy());
    req.on('data',chunk=>{
      if (res.writableEnded) return;
      size+=chunk.length;
      if (size>maxBytes) return send(413);
      chunks.push(chunk);
    });
    req.on('end',()=>{
      if (res.writableEnded) return;
      try { dispatch(handle,Buffer.concat(chunks,size),send); }
      catch { send(500,error(-32603,'Internal EQ error')); }
    });
  });
  server.setTimeout(15000);
  return server.listen(port,host);
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.X8_MCP_PORT ?? 8938);
  const server=listen({port,publicOrigin:process.env.X8_PUBLIC_ORIGIN});
  server.on('listening',()=>console.error('EQ drafts listening on '+host+':'+server.address().port+'/mcp'));
}
