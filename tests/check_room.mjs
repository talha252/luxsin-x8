// Run the packaged assets without an Android device, microphone or network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = vm.createContext({window:{}});
for (const file of ['eq','profiles','room']) {
  const source = new URL('../android/assets/'+file+'.js',import.meta.url);
  vm.runInContext(readFileSync(source,'utf8'),context);
}
const {parse,valid,predict,levelAt,errorMessage} = context.window.X8Room;
const close = (a,b) => assert(Math.abs(a-b)<1e-8, a+' vs '+b);
const plain = value => JSON.parse(JSON.stringify(value));
const bad = (value,code) => assert.throws(()=>parse(value),e=>
  e.code===code && errorMessage(e,'en')===e.message && e.message!==errorMessage(e,'tr'));
const frequencies = [20,40,80,160,320,640,1280,2560,5120,10240,20000];
const sweep = frequencies.map((hz,i)=>[hz,70+i/2]);
const text = sweep.map(pair=>pair.join(',')).join('\n');
const rew = ['\uFEFF* Measurement data measured by REW','* Sample rate: 48000','',
  '* Freq(Hz) SPL(dB) Phase(degrees)','0.000 0 0','19.2 60 180',
  ...sweep.map(([x,y])=>x.toFixed(6)+' '+y.toFixed(3)+' -1.89e+2'),'22000 82 5'].join('\r\n');
const variants = [
  rew, text, 'Frequency (Hz),SPL (dB)\n'+text,
  '# Comment\nHz,Level\n'+text+'\n20,70',
  'freq_hz,level_db,phase_deg\n'+text.split('\n').map(row=>row+', -0.1').join('\n'),
  'Frequency [Hz], Magnitude [dB]\n'+text.replaceAll(',',', '),
  '"Freq","dB","Phase"\n'+sweep.map(([x,y])=>'"'+x+'","'+y+'","0"').join('\n'),
  'sep=;\nFrekans (Hz);Seviye (dB)\n'+sweep.map(([x,y])=>x+';'+y.toFixed(1).replace('.',',')).join('\n'),
  sweep.map(([x,y])=>x.toFixed(1).replace('.',',')+' '+y.toFixed(1).replace('.',',')).join('\n'),
  sweep.map(([x,y])=>x+'\t'+y+'\t0').reverse().join('\r'),
  'Freq (Hz) SPL (dB)\n'+sweep.map(([x,y])=>x+'   '+y).join('\n')
];
for (const source of variants) {
  const parsed=parse(source);
  assert(valid(parsed));
  assert.deepEqual(plain(parsed),sweep);
}
bad(null,'format');
bad('\0','format');
bad(' '.repeat(2*1024*1024+1),'size');
bad('','short');
bad(text.split('\n').slice(0,7).join('\n'),'short');
bad('20,70\n'.repeat(30),'short');
bad(text+'\n20,71','duplicate');
for(const row of ['2000,NaN','2000,1e9999','2000,123dB','2000,','2000,,50','2000,70,0,0',
  '2000,70,0','<img src=x>','2000,0x30','2000,Infinity','2000,-','2000,,']) {
  bad(text+'\n'+row,row.includes('9999')?'range':'format');
}
for(const row of ['time,pressure','freq (kHz),level','Frequency,Left,Right','Frequency,SPL,SPL',
  '* Freq(Hz) Impedance(ohms) Phase(degrees)']) {
  bad(row+'\n'+text,'format');
}
bad(rew+'\n350 60 phase','format');
bad(text+'\n4000,300','range');
bad(text+'\n-20,75','range');
bad(text+'\n2000,-301','range');
assert(valid(sweep));
for(const t of [null,{},[],sweep.slice(0,7),sweep.slice().reverse(),[...sweep,[20001,75]],
  [...sweep,[20000,75]],[[20,NaN],...sweep.slice(1)],[[20,241],...sweep.slice(1)],
  [[20,75,0],...sweep.slice(1)],[[20,'75'],...sweep.slice(1)]]) assert(!valid(t));

const peaks = Array.from({length:19981},(_,i)=>[20+i,i===10900?112:i===10901?20:70]);
const compact = parse(peaks.map(pair=>pair.join(',')).join('\n'));
assert(valid(compact) && compact.length<=320);
assert.deepEqual(plain(compact[0]),peaks[0]);
assert.deepEqual(plain(compact.at(-1)),peaks.at(-1));
assert(compact.some(([hz,db])=>hz===10920&&db===112));
assert(compact.some(([hz,db])=>hz===10921&&db===20));
for(const [hz,db] of compact) assert.equal(peaks[hz-20][1],db);
assert(!valid(peaks.slice(0,321)));
for(const size of [320,321,8000]) {
  const clustered = Array.from({length:size},(_,i)=>(20+i/10000)+' 70').join('\n');
  assert(valid(parse(clustered+'\n20000 70')));
}
assert.equal(parse(peaks.slice(0,320).map(pair=>pair.join(',')).join('\n')).length,320);

for(const hz of [0,10,20001,Infinity,NaN]) assert.equal(levelAt(sweep,hz),null);
close(levelAt(sweep,Math.sqrt(20*40)),70.25);
for(const [hz,db] of sweep) close(levelAt(sweep,hz),db);
const flat = sweep.map(([hz])=>[hz,70]);
const preset = {preamp:-4,filters:[{type:4,fc:1000,gain:3,q:.8}]};
const plot = predict(flat,preset), trimmed = predict(flat,preset,true);
close(levelAt(plot,1000),73);
close(levelAt(trimmed,1000),69);
assert.equal(levelAt(predict(flat.slice(2),preset),40),null);
assert.equal(predict(flat,{preamp:0,filters:[{type:99}]}),null);
assert.equal(predict([],preset),null);
assert.equal(preset.preamp,-4);
assert(flat.every(p=>p[1]===70));
for(const profile of context.window.X8Profiles.filter(p=>p.name.startsWith('LYD5'))) {
  const model = context.window.X8EQ.response(profile,48000);
  const curve = predict(sweep,profile,true);
  for(const [hz,db] of sweep) close(levelAt(curve,hz),db+model.gainAt(hz));
}
console.log('PASS  Room traces, '+variants.length+' REW / CSV formats, invalid rows, peak-preserving reduction, log cursor, LYD 5 previews with and without trim');
