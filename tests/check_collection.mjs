// Exercise the real app data model with a memory-only Android bridge.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},TextEncoder});
for(const file of ['eq','designer','profiles','room','collection']){
  vm.runInContext(readFileSync('android/assets/'+file+'.js','utf8'),ctx);
}
const {X8Collection:create}=ctx.window;
let stored='',fail=false;
const files={load:()=>stored,save(raw){if(fail)return false;stored=raw;return true;}};
const old={t5:'X8EQ1 t5 2 vocal_up',lyd5:'X8EQ1 lyd5 2 warmth_up'};
const legacy={getRecipe:m=>old[m]};
let lib=create(files,legacy);
assert.equal(lib.latest('t5'),old.t5);assert.equal(lib.latest('lyd5'),old.lyd5);
assert.equal(create(files,legacy).get().data.t5.versions.length,1);
assert(lib.add('X8EQ1 t5 1 warmth_down','Spoken word','First note'));
assert(lib.add('X8EQ1 t5 3 warmth_down','Spoken word','Alternate'));
assert(lib.pair('t5','v3','v1'));
assert(lib.preferences({model:'lyd5',lang:'tr',page:'room'}));
lib=create(files,legacy);
assert.equal(lib.get().data.t5.b,'v1');
assert(lib.undo());
assert.equal(lib.get().data.t5.versions[0].id,2);
assert.equal(lib.get().lang,'tr');
assert(!lib.undo());assert(!lib.remove('t5',999));
const snap=stored;
assert(!lib.edit('t5',2,'','Empty name'));assert(!lib.add('X8EQ1 t5 1 bass_down bass_up'));
assert(!lib.add('X8EQ1 t5 2 vocal_up','123','x'.repeat(401)));
assert(!lib.edit('t5',2,'abc\ud800',''));
assert.equal(stored,snap);
fail=true;assert(!lib.edit('t5',2,'Failed','No overwrite'));
assert.equal(lib.get().data.t5.versions[0].name,'Spoken word');
assert.equal(stored,snap);
fail=false;
assert(lib.edit('t5',2,'Revised','Güçlü sesler'));assert(lib.remove('t5',2));assert(lib.remove('t5',1));
assert.equal(create(files,legacy).latest('t5'),'');
assert(lib.undo());assert.equal(lib.latest('t5'),old.t5);
const session={a:'A',b:'B',heardA:true,heardB:false};
assert(lib.listen('t5',session,[]));
session.a='will not mutate state';
assert.equal(lib.get().data.t5.session.a,'A');
assert(lib.listen('lyd5',null,[{a:'One',b:'Two',note:'Bas',choice:'tie',at:Date.now()}]));
const trace=Array.from({length:30},(_,i)=>[20+10*i,70]);
assert(lib.trace('left',trace));assert(lib.trace('right',trace));
const file=lib.exportData();
assert(!file.includes('undo')&&!file.includes('lang'));
const original=lib.parse(file);
assert(lib.add('X8EQ1 t5 1 punch_up','Transient'));
assert(lib.restore(original));assert.equal(lib.exportData(),file);assert(lib.undo());
assert.equal(lib.get().data.t5.versions[0].name,'Transient');
const active=lib.exportData();
for(const mutate of [
 d=>d.ip='192.168.1.1',d=>d.schema=2,d=>d.format='wrong',
 d=>d.lyd5.versions[0].recipe='X8EQ1 t5 2 vocal_up',d=>d.t5.versions[0].recipe='X8EQ1 t5 1 alien',
 d=>d.t5.versions[0].recipe='X8EQ1 t5 1 vocal_up vocal_down',
 d=>d.t5.versions[0].token='private',d=>d.t5.session.a='B',d=>d.t5.session.heardA='no',
 d=>d.t5.a='v556',d=>d.lyd5.b=d.lyd5.a,d=>d.lyd5.results[0].choice='z',
 d=>d.traces.left[0]=[5000,0],d=>d.traces.right[2][0]='500',d=>d.traces.left='invalid',
 d=>d.t5.versions[0].id=Infinity,d=>d.t5.versions[0].name='x'.repeat(65),
 d=>d.lyd5.results[0].at=0,d=>d.t5.versions=Array(50).fill(d.t5.versions[0])
]){
  const d=JSON.parse(file);mutate(d);
  assert.throws(()=>lib.parse(JSON.stringify(d)));assert(!lib.restore(d));assert.equal(lib.exportData(),active);
}
assert.throws(()=>lib.parse('{"__proto__":true}'));
for(let i=lib.get().data.lyd5.versions.length;i<48;i++)assert(lib.add(old.lyd5,'v'+i));
assert(!lib.add(old.lyd5));assert.equal(lib.error(),'full');
assert.equal(create(files,legacy).get().data.lyd5.versions.length,48);
const broken=create({load:()=>'!corrupt',save:()=>assert.fail('overwriting damaged file')},legacy);
assert(broken.locked());assert(!broken.add(old.t5));
const recovery=create({load:()=>'!corrupt',save:raw=>!!JSON.parse(raw)},legacy);
assert(!recovery.restore(original));assert(recovery.locked());
assert(!recovery.restore({untrusted:1},true));assert(recovery.locked());
assert(recovery.restore(original,true));assert(!recovery.locked());assert.equal(recovery.exportData(),file);
console.log('PASS  EQ library migration, edit/undo, pair resume, failed writes, votes, traces, JSON round-trip, 19 malformed backups, 48-version cap and corrupt-state guard.');
