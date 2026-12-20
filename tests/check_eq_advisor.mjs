// Exercise the packaged assistant without a DOM, microphone or Android bridge.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({window:{}});
for (const name of ['eq','profiles','designer','curve-editor','eq-advisor']) {
  const path = new URL('../android/assets/' + name + '.js', import.meta.url);
  vm.runInContext(readFileSync(path, 'utf8'), ctx);
}
const {X8EQAdvisor:A, X8Designer:D, X8EQ, X8Profiles} = ctx.window;
const plain = item => JSON.parse(JSON.stringify(item));
const near = (a,b,epsilon=1e-8) => assert.ok(Number.isFinite(a) && Math.abs(a-b)<epsilon, a+' vs '+b);
const peak = (fc,gain,q=1) => ({type:4,fc,gain,q});
const doc = (filters,preamp=0) => ({name:'Draft',preamp,filters});
const flat = doc([peak(1000,0)]);
const options = {doc:flat,device:'lyd5',goals:['vocal_up'],strength:2,rate:48000};
const propose = (d,extra={}) => A.propose({...options,doc:d,...extra});
const inspect = (d,extra={}) => A.inspect({...options,doc:d,...extra});
const bass = {goals:['bass_down']};
const headphones = {device:'t5'};

// Raw anchors and peak exclude preamp. Modeled headroom includes trim.
const source = doc([peak(2200,.5),peak(2200,1.2),{...peak(120,15),off:true}],-3);
const before = JSON.stringify(source);
const info = inspect(source);
assert.deepEqual(plain(info.values.map(v=>v.hz)),[120,2200,8000]);
near(info.values[1].db,1.7);
near(info.peakDb,1.7);
near(info.peakHz,2200,.01);
near(info.marginDb,1.3);
near(info.requiredTrimDb,1.7);
assert.deepEqual(plain(inspect(source,headphones).values.map(v=>v.hz)),[120,2400,8000]);
assert.deepEqual(inspect({...source,preamp:0}).values,info.values);
const covered = propose(source)[0];
assert.equal(covered.reason,'met');
assert.equal(covered.skip,true);
assert.equal(covered.delta,0);
assert.equal(JSON.stringify(source),before);

// Shelves participate in the combined response and the independent shelf
// reserve, but neither shelves nor disabled peaks can become destinations.
const shelf = {type:5,fc:250,gain:-1,q:.71};
const low = doc([shelf,{...peak(160,-13),off:true}],-2);
const partial = propose(low,bass)[0];
near(inspect(low).requiredTrimDb,.1);
near(partial.before,X8EQ.response({filters:[shelf],preamp:0},48000).gainAt(160));
assert.equal(partial.reason,'reduced');
assert.equal(partial.index,-1);
assert.equal(partial.requested,-1.5);
assert.equal(partial.delta,-.7);
assert.equal(propose(doc([{...shelf,gain:-3}]),bass)[0].reason,'met');
assert.equal(propose(doc([peak(2200,-5)]))[0].delta,1);
assert.equal(propose(doc([peak(2200,1),peak(2200,-1)]))[0].delta,1);
const half = propose(doc([peak(2200,.5,1.2)]))[0];
assert.deepEqual(plain(half.band),peak(2200,1,1.2));
assert.equal(half.delta,.5);
assert.equal(half.index,0);
const narrow = propose(doc([peak(2200,1,10)]))[0];
assert.equal(narrow.reason,'reduced');
assert.equal(narrow.band.q,10);
assert.ok(narrow.delta>0 && narrow.delta<=.3);

// The same request uses different control frequencies on T5 and LYD 5.
const voices = {goals:['bass_down','vocal_up']};
for (const [device,centres,profile] of [['lyd5',[160,2200],3],['t5',[150,850,2400],0]]) {
  const props = {...voices,device};
  const rows = propose(flat,props);
  assert.deepEqual(plain(rows.map(r=>r.target)),centres);
  assert.equal(rows[0].index,0);
  assert.ok(rows.every(r=>r.reason==='full' && r.delta===r.requested));
  for (const rate of [44100,48000,96000,192000]) {
    assert.ok(propose(X8Profiles[profile],{...props,rate}).every(r=>r.skip && r.reason==='met'));
  }
}

// A full bank can accept a matching or nearby broad peak. Preserve the
// current Hz/Q. Block proposals that need an eleventh band in the UI.
const occupied = Array.from({length:10},(_,i)=>peak(400+i*20,-.2,1.2));
occupied[0] = {...peak(2200,1),off:true};
occupied[1] = peak(2199,-.5,2.1);
occupied[2] = peak(2150,-.5,1.9);
occupied[3] = {type:6,fc:2200,gain:0,q:.7};
const busy = doc(occupied);
const original = JSON.stringify(busy);
const [bassRow,voiceRow] = propose(busy,voices);
assert.equal(bassRow.index,-1);
assert.equal(voiceRow.index,2);
assert.deepEqual(plain(voiceRow.band),peak(2150,.5,1.9));
assert.deepEqual(propose(busy,voices),propose(busy,{goals:[...voices.goals].reverse()}));
assert.equal(JSON.stringify(busy),original);
const slots = doc(occupied.map((b,i)=>i===6?peak(50,0):b));
assert.equal(propose(slots,voices)[0].index,6);

// Keep usable suggestions when only one goal is beyond the sample rate.
const lowRate = {rate:8000,goals:['vocal_up','treble_up']};
assert.equal(inspect(flat,lowRate).values[2].db,null);
const [vocal,air] = propose(flat,lowRate);
assert.equal(vocal.delta,1);
assert.equal(air.reason,'range');
assert.equal(air.before,null);
assert.equal(air.skip,true);
assert.equal(air.index,-1);
const invalidNyquist = doc([peak(4000,2)]);
assert.equal(inspect(invalidNyquist,lowRate).peakDb,null);
assert.ok(propose(invalidNyquist,lowRate).every(r=>r.skip && r.reason==='range'));
for (const rate of [NaN,0,-1,768000,'48000']) {
  assert.equal(inspect(flat,{rate}).marginDb,null);
  assert.ok(propose(flat,{rate}).every(r=>r.reason==='range'));
}
for (const input of [doc([peak(150,16)]),doc([peak(150,1)],2),
  doc([{...peak(160,-1),off:1}]),doc(Array(11).fill(peak(800,0)))]) {
  assert.throws(()=>propose(input),/invalid/);
}
assert.throws(()=>propose(flat,{goals:['vocal_down','vocal_up']}),/conflict/);
assert.throws(()=>propose(flat,{goals:['unsupported']}),/invalid/);
assert.throws(()=>propose(flat,{device:'other'}),/invalid/);

// Complete supported recipes should never accumulate additional filters on
// a second pass, even when individual goals overlap and nearly cancel out.
const goals = Object.keys(D.labels);
let checked = 0;
for (let mask=1; mask<1<<goals.length; mask++) {
  const group = goals.filter((g,i)=>mask & (1<<i));
  if (group.length>4) continue;
  for (const device of ['t5','lyd5']) for (const strength of [1,2,3]) {
    let recipe;
    try { recipe = D.create(device,group,strength); }
    catch (e) { assert.equal(e.message,'conflict'); continue; }
    const rows = propose(recipe.preset,{goals:group,device,strength});
    assert.equal(rows.length,recipe.preset.filters.length);
    assert.ok(rows.every(r=>r.skip && r.reason==='met' && r.delta===0),recipe.recipe);
    checked++;
  }
}
assert.equal(checked,1302);
console.log('PASS  EQ advisor anchors, overlapping peaks, shelves, bypass, trim, PCM range, slot reuse and',
  checked,'complete recipes with no duplicate edits.');
