import {once} from 'node:events';
import {createHandler} from './handler.mjs';

const handle=createHandler();
const envelope=(id,body)=>({jsonrpc:'2.0',id,...body});
const error=(code,message)=>({error:{code,message}});

// UTF-8 framed by LF. Bound memory even if a client never sends a delimiter.
const line=Buffer.alloc(65536), decoder=new TextDecoder('utf-8',{fatal:true});
let used=0, overflow=false;
function finish() {
  if (overflow) return envelope(null,error(-32600,'Message too large'));
  if (!used) return;
  let message;
  try { message=JSON.parse(decoder.decode(line.subarray(0,used))); }
  catch { return envelope(null,error(-32700,'Invalid JSON')); }
  return handle(message);
}
for await (const chunk of process.stdin) {
  for (const byte of chunk) {
    if (byte!==10) {
      if (used<line.length) line[used++]=byte;
      else overflow=true;
      continue;
    }
    const response=finish();
    used=0; overflow=false;
    if (response&&!process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
  }
}
