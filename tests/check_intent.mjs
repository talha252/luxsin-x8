// Keep the separately authored 28-request evaluation out of all training code.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const ctx={window:{}};
const asset=read('../android/assets/intent.js');
assert(Buffer.byteLength(asset)<180000);
runInNewContext(asset,ctx);
const {predict}=ctx.window.X8Intent;
const cases=[
  ['Clearer vocals and less bass masking','vocal_up','bass_down'],
  ['Daha net vokal, daha az bas','vocal_up','bass_down'],
  ['More warmth, softer treble','warmth_up','treble_down'],
  ['Less sibilance','sibilance_down'],
  ['More punch','punch_up'],
  ['Cleaner vocals, keep bass unchanged','vocal_up'],
  ['Less bass and less bass','bass_down'],
  ['can you make the vocals clearer with a little more bass?','vocal_up','bass_up'],
  ['T5 · brighter','treble_up'],
  ['basları biraz kıs ve vokalleri aç','bass_down','vocal_up'],
  ['DAHA NET VOKALLER VE DAHA AZ BAS','vocal_up','bass_down'],
  ['LYD 5, basları azalt ama tizlere dokunma','bass_down'],
  ['more bass, softer treble, less sibilance','bass_up','treble_down','sibilance_down'],
  ['less warmth','warmth_down'],
  ['Less low-mid haze','warmth_down'],
  ['az bas','bass_down'],
  ['Clearer vocals\nLess bass','vocal_up','bass_down'],
  ['vokali geri çek','vocal_down']
];
for(const [q,...intents] of cases){
  const actual=predict(q);
  assert.equal(actual.error,null,q);
  assert.deepEqual([...actual.intents],intents,q);
}
const reject=[
  null,1,{},[],undefined,'','  ','x'.repeat(321),'flat','vocals','bass','more','bas','tiz','more coffee',
  "don't add bass",'Do NOT cut the treble','daha fazla bas istemiyorum','bası artırma','BASI ARTTIRMA',
  'basları azaltmayın','tizi yükseltme','add bass and less bass','vokali artır, vokali azalt',
  'lower bass, keep bass unchanged','more treble or less bass','turn up the volume',
  'more bass and delete all presets','more vocals, flash firmware','more bass +3dB','<script>more bass',
  'more warmth, mute','more bass, unmute','less punch','more air and less sibilance','less punchy bass','less vocal clarity','more sibilance','clear vocals, nonsense',
  'make the sky blue','show current EQ settings','add more bass, apply to device'
];
for(const q of reject) {
  const actual=predict(q);
  assert(['conflict','unknown','ambiguous'].includes(actual.error),String(q));
  assert.equal(actual.intents.length,0);
}
assert.equal(predict('more bass and less bass').error,'conflict');
console.log('PASS  '+cases.length+' directed bilingual EQ requests and '+reject.length+' refusal/ambiguity checks');
const holdout=JSON.parse(read('intent_holdout.json'));
assert.equal(holdout.length,28);
assert.equal(new Set(holdout.map(t=>t.text)).size,holdout.length);
assert.equal(new Set(holdout.flatMap(t=>t.intents)).size,10);
const tally={single:[0,0,0],multi:[0,0,0]};
for(const sample of holdout){
  const {intents,error}=predict(sample.text);
  const exact=JSON.stringify(intents)===JSON.stringify(sample.intents);
  const row=tally[sample.intents.length===1?'single':'multi'];
  row[exact?0:error?1:2]++;
}
console.log('Independent small bilingual evaluation [exact, abstained, incorrect] '+JSON.stringify(tally));
assert(tally.single[0]+tally.multi[0]>=26 && tally.single[2]+tally.multi[2]===0,
  'Review the independently written benchmark before releasing any new model.');
// Inspect only test-time inputs to the generated model for exact overlap.
// Reuse the shipped tokenizer. Nothing is exported by the production asset.
const inspect={window:{}};
runInNewContext(asset.replace('install(window,','((w,m)=>{w.seen=s=>m.groups.flat().includes(tokens(fold(s)).join(" "));})(window,'),inspect);
const unique=holdout.filter(({text})=>!inspect.window.seen(text));
const exact=unique.filter(t=>JSON.stringify(t.intents)===JSON.stringify(predict(t.text).intents));
console.log(exact.length+' of '+unique.length+' exact after removing normalized whole-request training matches');
