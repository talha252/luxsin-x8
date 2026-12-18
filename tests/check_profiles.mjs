// Compare every shipped preset with its plain text, Batch Edit and measured model fixtures.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const ctx={window:{}};
for(const name of ['eq.js','profiles.js'])runInNewContext(src('android/assets/'+name),ctx);
const {X8Profiles:profiles,X8EQ:engine}=ctx.window;
assert.equal(profiles.length,6);
const checks=src('profiles/Model-Checks.csv').trim().split(/\r?\n/).slice(1).map(row=>row.split(','));
assert.equal(checks.length,36);
for(const p of profiles){
  const name=p.name.replaceAll(' ','-')+'.txt';
  const block=src('profiles/Luxsin-Batch-Edit/'+name).trim().split(/\r?\n/);
  const eqapo=src('profiles/EqualizerAPO/'+name).trim().split(/\r?\n/);
  assert.equal(block.length,11);
  assert.equal(block[0],'Preamp:'+p.preamp+'dB');
  assert.equal(eqapo[0],'Preamp: '+p.preamp.toFixed(1)+' dB');
  assert.equal(eqapo.length-1,p.filters.length);
  for(let i=1;i<=10;i++){
    const [_,num,hz,gain,q]=block[i].match(/^Filter (\d+): ON PEAK Fc (\d+) Hz Gain ([-.\d]+) dB Q ([.\d]+)$/);
    assert.equal(+num,i);
    if(i>p.filters.length){assert.equal(+gain,0);continue;}
    const b=p.filters[i-1];
    assert.deepEqual([+hz,+gain,+q],[b.fc,b.gain,b.q]);
    assert.equal(eqapo[i],'Filter '+i+': ON PK Fc '+hz+' Hz Gain '+b.gain.toFixed(1)+' dB Q '+b.q.toFixed(1));
  }
  for(const fs of [44100,48000,88200,96000,176400,192000]){
    const row=checks.find(x=>x[0]===p.name&&+x[1]===fs);
    const model=engine.response(p,fs);
    assert.ok(model.peakDb < -1);
    const shape=engine.response({...p,preamp:0},fs);
    for(const [i,hz] of [[6,150],[7,2400]]){
      assert.ok(Math.abs(shape.gainAt(hz)-Number(row[i]))<0.00051);
      assert.ok(Math.abs(shape.gainAt(hz)+p.preamp-model.gainAt(hz))<1e-9);
    }
  }
}
console.log('PASS  6 local profiles, 60 Luxsin slots, desktop files, 36 models and preamp differences');
