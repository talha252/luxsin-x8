// Deterministic transfer function checks, independent of Android and the DOM.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const window={};
for (const script of ['eq','curve-editor','blind-test']) {
  vm.runInNewContext(readFileSync(new URL('../android/assets/'+script+'.js',import.meta.url),'utf8'), {window});
}
const {match}=window.X8BlindTest;
const flat={name:'Flat',autoPre:0,canDel:1,preamp:0,filters:[]};
const band={fc:1000,gain:-3,q:1,type:4};
const withBand=(f={},preamp=0)=>({...flat,preamp,filters:[{...band,...f}]});

test('Matching never boosts the quieter curve. Equal filters with different trim are a control.',()=>{
  const pair=[flat,withBand({gain:0},-7.5)];
  const copy=structuredClone(pair);
  const trial=match(...pair,48000);
  assert.equal(trial.gap,0);
  assert.equal(trial.control,true);
  assert.equal(trial.curves[0].preamp,-7.5);
  assert.equal(trial.curves[1].preamp,-7.5);
  assert.equal(trial.curves[0].name,trial.curves[1].name);
  assert.equal(trial.curves[0].filters[0].gain,0);
  assert.deepEqual(pair,copy);
});

test('The same pink-noise power estimate holds for the reversed assignment at each PCM rate',()=>{
  const cutoff=withBand({type:'LOW_SHELF',gain:-8.1,q:.71});
  for (const rate of [8000,44100,48000,96000,192000]) {
    const pair=match(flat,cutoff,rate);
    const reversed=match(cutoff,flat,rate);
    const rms=curve=>{
      const {gainAt}=window.X8EQ.response(curve,rate);
      let sum=0;
      for(let i=0;i<2048;i++)sum+=10**(gainAt(20*(Math.min(20000,.49*rate)/20)**((i+.5)/2048))/10);
      return 10*Math.log10(sum/2048);
    };
    assert.equal(pair.control,false);
    assert(pair.gap<=.05);
    assert(pair.curves[0].preamp<0);
    assert.equal(pair.curves[1].preamp,-.1);
    assert(Math.abs(Math.abs(rms(pair.curves[0])-rms(pair.curves[1]))-pair.gap)<.0001);
    assert.deepEqual(pair.curves,reversed.curves.reverse());
  }
});

test('Original filters are preserved while additional temporary trim covers overlapping gains and shelf overshoot',()=>{
  const preset={...flat,filters:[{...band,gain:5},{...band,gain:6,type:6,q:.71}]};
  const {curves}=match(flat,preset,48000);
  assert(curves[1].preamp<=-11.1);
  assert(curves[0].preamp<=0);
  assert.deepEqual(structuredClone(curves[1].filters),preset.filters);
  assert.equal(preset.preamp,0);
});

test('Unmatchable or unsupported trials refuse to construct a listening pair',()=>{
  const quiet=withBand({type:6,q:.71,fc:60,gain:-15},-15);
  const impossible=match(flat,quiet,48000);
  assert.equal(impossible.error,'budget');
  assert(impossible.gap>1);
  const tooHot={...flat,filters:[{...band,gain:8},{...band,gain:8}]};
  assert.equal(match(tooHot,flat,48000).error,'budget');
  for(const curve of [null,{...flat,autoPre:1},withBand({fc:4000}),withBand({q:0}),
      withBand({type:6,q:.72}),withBand({type:1}),withBand({gain:-3.05}),
      {...flat,preamp:-15.1},{...flat,filters:Array(11).fill(band)}]){
    assert.equal(match(curve,flat,8000).error,'curve');
    assert.equal(match(flat,curve,8000).error,'curve');
  }
  for (const rate of [NaN,0,null,192001])assert.equal(match(flat,flat,rate).error,'curve');
});
