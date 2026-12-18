// Synthetic library and X8 snapshots. No Android bridge in this context.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({window:{},TextEncoder});
for(const file of ['eq','designer','profiles','room','collection','recommend'])
  vm.runInContext(readFileSync(new URL('../android/assets/'+file+'.js',import.meta.url),'utf8'),ctx);
const {X8Collection,X8Designer:D,X8Recommend:R}=ctx.window;
const lib=X8Collection({load:()=>'',save:()=>true});
const d=D.parse('X8EQ1 lyd5 2 vocal_up bass_down');
const rec=()=>R.suggest(d,lib.get().data.lyd5);
const listen=(results)=>assert(lib.listen('lyd5',null,results));
const g='v1 · Warm',s='v2 · Warm';
const vote=(choice,a=g,b=s)=>({a,b,choice,note:'Do not use this text',at:10});
assert(lib.add('X8EQ1 lyd5 1 bass_down vocal_up','Warm'));
assert(lib.add('X8EQ1 lyd5 3 vocal_up bass_down','Warm'));
assert(lib.add('X8EQ1 lyd5 3 treble_down','Evening'));
listen([vote('b'),vote('a',s,g),vote('a'),vote('tie'),vote('a','Custom label'),
  vote('b',g,'v3 · Evening'),vote('a','T5 Vocal','T5 Balanced')]);
const before=lib.exportData(),snapshot=JSON.stringify(d);
assert.equal(rec().level,3);
assert.equal(rec().wins,2);
assert.equal(rec().count,3);
assert.equal(lib.exportData(),before);
assert.equal(JSON.stringify(d),snapshot);
listen([vote('a'),vote('b')]);
assert.equal(rec().level,1);
assert.equal(rec().wins,0);
assert.equal(R.suggest(d,lib.get().data.lyd5,2).level,2);
listen([vote('a','LYD5 Vokal','LYD5 Dengeli')]);
assert.equal(rec().level,2);
assert.equal(rec().approx,true);
listen([vote('b')]);
assert(lib.edit('lyd5',1,'Renamed',''));
assert.equal(rec().count,0);
assert(lib.undo());
assert(lib.remove('lyd5',2));
assert.equal(rec().count,0);

const now=100000;
const state={device:'Luxsin-X8',msgCount:1,peqEnable:1,peqSelect:0,output:0};
const peq={...state,peq:[{...d.preset,preamp:-10,autoPre:1}]};
const v={state,peq,checked:now,observed:now,eqAt:now,connected:true,live:true};
const selected=R.reference(d,v,now);
assert.equal(selected,peq.peq[0]);
assert(R.difference(d,selected).every(row=>row.delta===0));
assert(R.difference(d,{filters:[]}).some(row=>row.delta>0));
assert.equal(R.difference(d,{filters:[{type:112}]}),null);
assert.equal(R.reference(d,{...v,state:{...state,output:2}},now),'route');
assert.equal(R.reference(d,{...v,demo:true},now),'demo');
for(const patch of [{checked:now-4500},{observed:now-30000},{eqAt:now-30000},{eqAt:now+1},
    {live:false},{controlAction:'sending'},{peqAction:'verifying'},{eqLoading:true}])
  assert.equal(R.reference(d,{...v,...patch},now),'waiting');
for(const patch of [{msgCount:2},{peqEnable:0},{peqSelect:1},{peq:[{invalid:1}]}])
  assert.equal(R.reference(d,{...v,peq:{...peq,...patch}},now),'missing');
console.log('PASS  label-based A/B strength, ties, model and goal isolation, stale snapshots, filters-only deltas');
