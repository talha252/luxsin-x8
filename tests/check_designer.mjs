import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const box={window:{}};
for(const name of ['profiles','eq','designer']){
  vm.runInNewContext(readFileSync(new URL('../android/assets/'+name+'.js',import.meta.url),'utf8'),box);
}
const {X8Designer:D,X8EQ,X8Profiles}=box.window;
for(const [device,row] of [['t5',0],['lyd5',3]]){
  const d=D.parse('X8EQ1 '+device+' 2 vocal_up bass_down');
  assert.deepEqual(d.preset.filters,X8Profiles[row].filters);
  assert.equal(d.preset.preamp,X8Profiles[row].preamp);
  assert(!D.prompt(device,'more punch',1).includes('192.168.'));
  assert(D.prompt(device,'more punch',1).includes('x8_design_eq'));
}
for(const s of ['X8EQ1 t5 4 bass_up','X8EQ1 t5 1 bass_down bass_up','X8EQ1 t5 3 bass_up bass_up',
  'X8EQ1 t5 1 sibilance_down treble_up','X8EQ1 t5 3 unknown','X8EQ1 constructor 2 bass_up',
  'X8EQ1 t5 1 __proto__','X8EQ1 t5 2 vocal_down\nX8EQ1 t5 1 vocal_up',
  'X8EQ1 t5 1 bass_up; volume 100','X8EQ1 lyd5 1 treble_down warmth_up bass_down punch_up vocal_down']){
  assert.throws(()=>D.parse(s));
}
const goals=Object.keys(D.labels);
let tested=0,conflicts=0,lowest=Infinity;
for(let mask=1;mask<(1<<goals.length);mask++){
  const group=goals.filter((_,i)=>mask&(1<<i));
  if(group.length>4)continue;
  for(const model of ['t5','lyd5'])for(const level of [1,2,3]){
    let d;
    try{d=D.create(model,group,level);}
    catch(e){assert.equal(e.message,'conflict');conflicts++;continue;}
    tested++;
    assert.equal(D.parse(d.recipe).batch,d.batch);
    assert.equal(d.batch.split('\n').length,11);
    assert(d.preset.filters.length<=10&&d.preset.preamp>=-15&&d.preset.preamp<=-1);
    assert(d.preset.filters.every(b=>b.type==='PEAKING'&&b.fc>=20&&b.fc<=20000&&b.q>0&&Math.abs(b.gain)<=5));
    assert(d.preset.filters.reduce((v,f)=>v+Math.max(0,f.gain),d.preset.preamp)<=-.99999);
    for(const fs of [44100,48000,96000,192000]){
      const r=X8EQ.response(d.preset,fs);
      assert(r.points.length&&Number.isFinite(r.peakDb)&&r.peakDb<=-.99999);
      lowest=Math.min(lowest,-r.peakDb);
    }
  }
}
assert(tested>900&&conflicts>100);
console.log('PASS ',tested,'EQ drafts at four rates,',conflicts,'rejected combinations, minimum modeled margin',lowest.toFixed(2),'dB');
// Every published copy block must stay identical to the model-specific one-tap draft.
const guide=readFileSync(new URL('../profiles/Listening.md',import.meta.url),'utf8');
const blocks=guide.split('```text\n').slice(1).map(section=>section.split('\n```')[0]);
assert.equal(blocks.length,12);
assert.deepEqual(Object.keys(D.listening),['speech','stadium','music']);
for(const device of ['lyd5','t5']){
  const recipes=Object.values(D.listening).map(entry=>entry[device]);
  assert.equal(new Set(recipes).size,3);
  for(const recipe of recipes){
    const draft=D.parse(recipe);
    assert.equal(draft.device,device);
    assert.equal(draft.recipe,recipe);
    assert.ok(blocks.includes(recipe));
    assert.equal(blocks[blocks.indexOf(recipe)+1],draft.batch);
    for(const rate of [44100,48000,88200,96000,176400,192000]){
      const model=X8EQ.response(draft.preset,rate);
      assert.ok(model.points.length && Number.isFinite(model.peakDb) && model.peakDb <= -1);
    }
  }
}
console.log('PASS  six listening presets, matching copy blocks and 36 modeled responses');
