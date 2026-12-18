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

if (process.argv[2]?.endsWith('X8-Display-Lab-v0.8.0.html') && !control.power_cut) {
  console.log('PASS  Archived 0.8 display test has no cold-start controls.');
  process.exit(0);
}
for (const fn of ['scenario','power_cut','restore','generation','journal_ptr','excluded','audio_blocked','settings_ok'])
  assert.equal(typeof control[fn],'function','Missing cold-start export '+fn);

// The 0.9 lab retains only the simulated journal across a cut. Snapshot bytes
// into a separate buffer so a later mutation cannot change the reference.
const OFF=9,RUNNING_A=10,RESCUE=11,LOCKED=12;
const PAGE=145,LIVE=0xf0;
function snapshot(d){
  const ptr=d.journal_ptr();
  assert(ptr>0&&ptr+2*PAGE<=d.memory.buffer.byteLength,'Journal outside module memory');
  return Buffer.from(new Uint8Array(d.memory.buffer,ptr,2*PAGE));
}
function committed(bytes,serial,context){
  // Both snapshots are outside a save. Exactly one page must be committed.
  const pages=[bytes.subarray(0,PAGE),bytes.subarray(PAGE)].filter(p=>p[144]===LIVE);
  assert.equal(pages.length,1,context);
  const [page]=pages;
  assert.equal(page.toString('ascii',0,4),'X8PJ',context);
  assert.equal(page.readUInt32LE(4),1,context);      // Schema
  assert.equal(page.readUInt32LE(8),serial,context);
  assert.equal(page.readUInt32LE(16),0,context);     // No pending handoff
  // Independent bitwise check of the page's stored CRC, unlike the C nibble table.
  let crc=-1;
  for(const byte of page.subarray(0,140)){
    crc^=byte;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  assert.equal(page.readUInt32LE(140),(~crc)>>>0,context);
  return page;
}
function stopped(d,state,context){
  assert.equal(d.status(),state,context);
  assert.equal(d.rows(),0,context);
  assert.equal(d.frame(),0,context);
  assert.equal(d.audio_blocked(),1,context);
}
const scenarios=[
  // fixture, expected restart, excluded identities, additional journal saves
  [0,RUNNING_A,0,2], [1,RUNNING_A,2,2], [2,RESCUE,3,1], [3,LOCKED,255,0]
];
let cuts=0,unchanged=0;
const device=await fresh();
for(const [fixture,result,mask,saves] of scenarios){
  assert.equal(device.scenario(fixture),fixture);
  for(const angle of [0,90,180,270])for(const format of [0,1,2,3])for(const pad of [0,16,64]){
    const height=angle%180?W:H;
    for(const [rows,publish] of [[0,false],[height/2,false],[height,false],[height,true]]){
      const context='fixture='+fixture+' angle='+angle+' format='+format+' padding='+pad+
                    ' rows='+rows+' published='+publish;
      begin(device,angle,format,pad,59);
      assert.equal(device.audio_blocked(),1,context);
      const original=snapshot(device),serial=device.generation();
      assert(serial>0,context);
      const before=committed(original,serial,context);
      for(let row=0;row<rows;row+=band){
        assert.equal(device.step(0),STAGING,context);
        assert.equal(device.frame(),0,context);
        assert.equal(device.audio_blocked(),1,context);
      }
      assert.equal(device.rows(),rows,context);
      if(publish)commit(device,height);
      assert.equal(device.audio_blocked(),1,context);
      assert.deepEqual(snapshot(device),original,context);
      assert.equal(device.power_cut(),OFF,context);
      stopped(device,OFF,context);
      device.step(0);
      stopped(device,OFF,context);
      device.power_cut();
      stopped(device,OFF,context);
      if(result!==LOCKED){
        assert.deepEqual(snapshot(device),original,context);
        ++unchanged;
      }

      assert.equal(device.restore(),result,context);
      stopped(device,result,context);
      assert.equal(device.excluded(),mask,context);
      assert.equal(device.settings_ok(),Number(result!==LOCKED),context);
      assert.equal(device.generation(),result===LOCKED?0:serial+saves,context);
      const restored=snapshot(device);
      if(result!==LOCKED){
        const after=committed(restored,serial+saves,context);
        assert.equal(after.readUInt32LE(12),before.readUInt32LE(12)+1,context); // Boot epoch
        // Both refused IDs, both image records, route and all 6 level/cap pairs.
        assert.deepEqual(after.subarray(28,140),before.subarray(28,140),context);
      }
      for(const action of [()=>device.step(0),device.restore,device.power_cut]){
        action();
        stopped(device,result,context);
        assert.deepEqual(snapshot(device),restored,context);
      }
      ++cuts;
    }
  }
}
// Only an explicit new fixture may replace the last locked session.
assert.equal(device.scenario(0),0);
begin(device,0,0,0,60);
stage(device,H);
commit(device,H);
assert.equal(device.audio_blocked(),1);
console.log('PASS  '+cuts+' power cuts across '+layouts+' layouts, four points and four histories. No stale frames or audio grants.');
console.log('PASS  '+unchanged+' intact journals retained exclusions and all settings. '+(cuts-unchanged)+' corrupt histories stayed locked.');
