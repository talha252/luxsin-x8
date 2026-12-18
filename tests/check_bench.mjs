// Run the shipping simulator's embedded, freestanding C module without its UI.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const html = readFileSync(process.argv[2] || new URL('../android/assets/simulator.html', import.meta.url),'utf8');
const b64 = html.match(/atob\('([A-Za-z0-9+/=]+)'\)/)[1];
const module = new WebAssembly.Module(Buffer.from(b64,'base64'));
assert.deepEqual(WebAssembly.Module.imports(module),[]);
const {fresh,event,profile,reload,value:v,storage,memory,ram_frame} = new WebAssembly.Instance(module,{}).exports;
const pages=()=>new Uint8Array(memory.buffer,storage(),v(15));
function run(...actions){for(const id of actions) assert.equal(event(id),1);}
function boot(){assert.equal(fresh(),1);run(1,2);assert.equal(v(3),1);}
boot();
assert.equal(v(15),290);
assert.equal(v(16),294);
for(let route=0;route<6;route++) {
  for(let step=0;step<=294;step++) {
    boot();
    const level=v(20+route),cap=v(30+route);
    assert.equal(profile(route,-875,-740,step),step<294?2:1);
    assert.equal(reload(),1);
    assert.equal(event(11),0);
    run(1,2);
    assert.equal(v(3),1);
    assert.equal(v(9),step<291?0:route);
    assert.equal(v(20+route),step<291?level:-875);
    assert.equal(v(30+route),step<291?cap:-740);
  }
}
console.log('PASS  Embedded Wasm, zero imports, 6 routes × 295 save boundaries, restart muted');
boot();
run(3,2,1,4,1,2);
assert.equal(v(1),0);
assert.equal(v(5),2);
assert.equal(v(3),1);
const copy=pages().slice();
for(let i=0;i<copy.length*8;i++){
  pages().set(copy);
  pages()[i>>3]^=1<<(i%8);
  if(reload()){
    run(1);
    assert.notEqual(v(1),1);
  }
  assert.equal(event(11),0);
}
console.log('PASS  2,320 single-bit corruptions after fallback. Failed B never selected. Audio never permitted.');
boot();
run(3,2,1,4,1,5,1);
const saved=pages().slice();
assert.equal(v(5),3);
run(24);
assert.equal(ram_frame(),0);
run(19);
for(const expected of ['04c05a1d08476a4a004cde4419be4c5f0078336e0618bf9abdb96b253fe4119e',
                       'c4d206b88ef74ae66ef1f73b6e784c24fec69bbd6e84bae0ea11302a92941a06']){
  const addr=ram_frame();
  assert(addr);
  const pixels=new Uint8Array(memory.buffer,addr,960*480*2);
  assert.equal(createHash('sha256').update(pixels).digest('hex'),expected);
  run(20);
}
run(20);
assert.equal(v(17),2);
for(const fault of [21,22,23]){
  run(fault);
  assert.equal(ram_frame(),0);
  assert.equal(v(3),0);
  assert.equal(event(11),0);
  assert.deepEqual(pages(),saved);
  run(19);
}
assert.equal(reload(),1);
assert.equal(ram_frame(),0);
run(1);
assert.equal(v(5),3);
assert.equal(v(1),2);
console.log('PASS  RAM rescue matches native + ARM926 frame hashes at 0 s and 1 s. Journal untouched across proof loss, timeout and RAM power loss.');
const original=pages().slice();
for(const [fault,expected] of [[0,0],[1,-4],[2,-6],[3,1]]){
  const isolated=new WebAssembly.Instance(module,{}).exports;
  assert.notEqual(isolated.memory,memory);
  assert.equal(isolated.rehearse(fault),expected);
  assert.deepEqual(pages(),original);
  assert.equal(isolated.value(3),0);
  assert.equal(isolated.event(11),0);
  assert.equal(isolated.ram_frame(),0);
  if(!fault){
    assert.equal(isolated.value(1),2);
    assert.equal(isolated.value(5),3);
    assert.equal(isolated.value(9),5);
    for(let i=0;i<6;i++){
      assert.equal(isolated.value(20+i),-700-i*10);
      assert.equal(isolated.value(30+i),-540-i*10);
    }
  }
  if(fault===1)assert.equal(isolated.value(17),4);
  if(fault===2)assert.equal(isolated.value(13),0);
}
console.log('PASS  Isolated cold starts, one-failure fallback, six restored profiles, minute rollover, late inhibit loss and journal damage.');
