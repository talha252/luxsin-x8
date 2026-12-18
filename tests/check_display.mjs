// Exercise the packaged WebAssembly ABI independently of the browser renderer.
// Pass the compiled .wasm or the standalone HTML with its embedded module.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const input=readFileSync(process.argv[2]||new URL('../build/display.wasm',import.meta.url));
const modules=input.subarray(0,4).equals(Buffer.from([0,97,115,109]))
  ? [input]
  : Array.from(input.toString('utf8').matchAll(/AGFzbQ[A-Za-z0-9+/]*={0,2}/g),
               m=>Buffer.from(m[0],'base64'));
const names=['memory','reset','step','status','rows','frame','pitch'];
const matches=modules.filter(b=>WebAssembly.validate(b)).map(b=>new WebAssembly.Module(b))
  .filter(mod=>names.every(key=>WebAssembly.Module.exports(mod).some(x=>x.name===key)));
assert.equal(matches.length,1,'Expected one module with the display ABI');
const [module]=matches;
assert.deepEqual(WebAssembly.Module.imports(module),[],'Display module must be self-contained');
const W=960,H=480,band=8;
const IDLE=0,STAGING=1,READY=2,INVALID=3,LOST=4,TIMEOUT=5,STALE=6,SHORT=7;

// Keep the ARM reference independent of the tiled renderer. Multiple timestamps
// within a displayed second must agree, including no-draw ticks before rollover.
const report=readFileSync(new URL('../reports/arm-test.txt',import.meta.url),'utf8');
const golden=new Map();
for(const [,ms,hash] of report.matchAll(/^\s*(\d+) ms\s+draw=[01]\s+([a-f0-9]{64})\s*$/gm)){
  if(Number(ms)>3600000)continue;
  const seconds=Math.floor(Number(ms)/1000);
  if(golden.has(seconds))assert.equal(golden.get(seconds),hash,'ARM tick mismatch at '+ms+' ms');
  golden.set(seconds,hash);
}
assert.deepEqual([...golden.keys()],[0,1,59,60,3599,3600]);

async function fresh(){
  const {exports:d}=await WebAssembly.instantiate(module,{});
  assert(d.memory instanceof WebAssembly.Memory);
  assert.equal(d.status(),IDLE);
  assert.equal(d.rows(),0);
  assert.equal(d.frame(),0);
  return d;
}
function begin(d,angle,format,pad,t){
  assert.equal(d.reset(angle,format,pad,t),STAGING);
  assert.equal(d.status(),STAGING);
  assert.equal(d.rows(),0);
  assert.equal(d.frame(),0,'Reset must hide any previously committed frame');
  assert.equal(d.pitch(),2*(angle%180?H:W)+pad);
}
function stage(d,end){
  for(let row=0;row<end;row+=band){
    assert.equal(d.step(0),STAGING);
    assert.equal(d.status(),STAGING);
    assert.equal(d.rows(),row+band);
    assert.equal(d.frame(),0,'A pending band or pending commit exposed pixels');
  }
}
function commit(d,height){
  assert.equal(d.step(0),READY);
  assert.equal(d.status(),READY);
  assert.equal(d.rows(),height);
  const ptr=d.frame();
  assert(ptr>0&&ptr+d.pitch()*height<=d.memory.buffer.byteLength,'Frame outside module memory');
  return new Uint8Array(d.memory.buffer,ptr,d.pitch()*height);
}
function latched(d,status,rows){
  for(const fault of [null,0,1,2,3,4,0]){
    if(fault!==null)assert.equal(d.step(fault),status,'A subsequent step cleared a terminal error');
    assert.equal(d.status(),status);
    assert.equal(d.frame(),0);
    assert.equal(d.rows(),rows);
  }
}
const control=await fresh();
begin(control,0,0,0,0);
stage(control,H);
commit(control,H);
let invalid=0;
for(const [index,values] of [[0,[-1,1,45,89,91,179,181,269,271,360,65536]],
                             [1,[-1,4,256]],[2,[-1,1,15,17,32,63,65,256]],
                             [3,[-1,3601,86400,0x80000000]]]){
  for(const value of values){
    const args=[0,0,0,0];
    args[index]=value;
    assert.equal(control.reset(...args),INVALID,'Layout accepted '+args.join(','));
    latched(control,INVALID,0);
    ++invalid;
  }
}
begin(control,90,3,64,3600);
stage(control,W);
commit(control,W);
console.log('PASS  Zero imports, idle, '+invalid+' invalid resets, latched errors and explicit restart');

// Independently map each logical point into the clockwise physical rectangle.
// Convert bytes back to the ARM reference layout without relying on host endian.
const canonical=Buffer.alloc(W*H*2);
function checkPixels(raw,angle,format,width,height,pitch,context,expected){
  const swapBytes=format&1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const px=angle===0?x:angle===90?H-1-y:angle===180?W-1-x:y;
    const py=angle===0?y:angle===90?x:angle===180?H-1-y:W-1-x;
    const src=py*pitch+px*2,dst=(y*W+x)*2;
    let word=raw[src+swapBytes]|(raw[src+1-swapBytes]<<8);
    if(format&2)word=((word&31)<<11)|(word&0x7e0)|(word>>>11);
    canonical[dst]=word;
    canonical[dst+1]=word>>>8;
  }
  for(let y=0;y<height;y++)for(let i=2*width;i<pitch;i++)
    if(raw[y*pitch+i]!==0)assert.fail(context+' changed padding at physical row '+y+', byte '+i);
  assert.equal(createHash('sha256').update(canonical).digest('hex'),expected,context);
}
let layouts=0,images=0;
for(const angle of [0,90,180,270])for(const format of [0,1,2,3])for(const pad of [0,16,64]){
  // No previous layout's pixel data can contaminate the zero-padding check.
  const d=await fresh(),width=angle%180?H:W,height=angle%180?W:H,pitch=width*2+pad;
  for(const [seconds,hash] of golden){
    begin(d,angle,format,pad,seconds);
    stage(d,height);
    const data=commit(d,height);
    assert.equal(d.pitch(),pitch);
    checkPixels(data,angle,format,width,height,pitch,
      'angle='+angle+' format='+format+' pad='+pad+' t='+seconds,hash);
    ++images;
  }
  ++layouts;
}
console.log('PASS  '+layouts+' layouts, '+images+' whole frames match ARM hashes, zero padding, separate commit');

let injections=0;
for(const angle of [0,90,180,270]){
  const d=await fresh(),height=angle%180?W:H;
  for(const [fault,status] of [[1,LOST],[2,TIMEOUT],[3,STALE],[4,SHORT]]){
    for(const rows of [0,height/2,height]){
      begin(d,angle,3,64,59);
      stage(d,rows);
      assert.equal(d.step(fault),status,'Unexpected fault '+fault+' at row '+rows+' of '+height);
      latched(d,status,rows);
      ++injections;
    }
  }
  begin(d,angle,3,64,60);
  stage(d,height);
  commit(d,height);
}
console.log('PASS  '+injections+' latched failures at first band, halfway and final commit, reset recovery');
