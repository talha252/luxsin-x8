import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window={};
await import('../android/assets/level-model.js');
const {decimal,pair,settings,seat,t5,interpolate,scaleDb}=window.X8LevelModel;
const base={vol:-30,signal:-18,trim:0,full:4.2,metres:3.5,switchDb:0};
function near(x,y){assert.ok(Math.abs(x-y)<1e-6,`${x} ≠ ${y}`);}

test('English and Turkish signed decimal inputs, with no implied reading for a missing field',()=>{
  near(decimal(' −32,5 '),-32.5);
  near(decimal('+.5'),.5);
  for(const bad of ['',' ','-','1e3','~30','1,2.3',[],null,undefined,Infinity])assert.ok(Number.isNaN(decimal(bad)));
});
test('Dynaudio single 85 dB reference plus 3.0103 dB power sum at 1 m',()=>{
  near(pair(100,1,0).lo,88.01029995664);
  near(pair(100,1,-6).lo,82.01029995664);
  near(pair(100,1,6).lo,94.01029995664);
  near(pair(200,2,0).lo,pair(100,1,0).hi);
  const all=pair(100,3.5,null);
  near(all.hi-all.lo,12);
  near(all.rows[1],(all.lo+all.hi)/2);
});
test('XLR example, halved reference for RCA, attenuation, distance and unknown switch',()=>{
  const r=settings(base);
  near(r.mv,16.72050116);
  near(r.lo,85+20*Math.log10(42/3.5)+10*Math.log10(2)-48);
  assert.deepEqual(settings({...base,switchDb:null}).rows.map(Math.round),[56,62,68]);
  near(settings({...base,full:2.1}).lo,r.lo-6.02059991328);
  near(settings({...base,trim:-5}).lo,r.lo-5);
  near(settings({...base,vol:-42}).lo,r.lo-12);
  near(settings({...base,metres:7}).lo,r.lo-6.02059991328);
  near(settings({...base,signal:-12}).lo,r.lo+6);
  assert.equal(r.headroom,false);
});
test('Reject index-as-dB, invalid inputs and over-range signals',()=>{
  for(const ov of [{vol:75},{vol:null},{vol:NaN},{signal:Infinity},{metres:0},{trim:1},{full:0},{full:undefined},{switchDb:3}]){
    assert.equal(settings({...base,...ov}).error,'input');
  }
  assert.equal(pair(0,3,0).error,'input');
  assert.equal(pair(900,3,null).error,'range');
  assert.equal(pair(900,3,6).rows[2],null);
  assert.ok(Number.isFinite(pair(900,3,-6).lo));
  assert.equal(settings({...base,vol:0,signal:-28}).headroom,true);
});
test('Measured seat reference moves by the displayed change once',()=>{
  near(seat({reading:65,refVol:-35,vol:-30}).lo,70);
  near(seat({reading:65,refVol:-35,vol:-38.5}).delta,-3.5);
  assert.equal(seat({reading:65,refVol:null,vol:-35}).error,'input');
  assert.equal(seat({reading:90,refVol:-50,vol:0}).error,'range');
});
test('Measured LYD 5 context binds position, switch, input, format and processing, not volume or lights',()=>{
  const {seatSetup}=window.X8LevelModel;
  const state={version:31,output:0,input:1,volume:140,dacVolumeDirect:0,dacGain:1,
    peqEnable:1,peqSelect:0,dsp_enable:1,audioFormat:'PCM 96 kHz',color_bass_gain:0};
  const key=seatSetup(state,3.5,0);
  assert.ok(key);
  for(const edit of [{input:2},{output:1},{dacGain:2},{audioFormat:'DSD'},{pcm:4},
    {color_bass_gain:1},{loudness_enable:1},{crossfeed_value:2},{width_value:0},{peqSelect:1}]){
    assert.notEqual(seatSetup({...state,...edit},3.5,0),key);
  }
  for(const edit of [{output:2},{dacVolumeDirect:1},{dacVolumeDirect:undefined},{peqEnable:undefined}]){
    assert.equal(seatSetup({...state,...edit},3.5,0),null);
  }
  assert.equal(seatSetup({...state,msgCount:42,volume:139,screenLight:1},3.5,0),key);
  assert.notEqual(seatSetup(state,3.6,0),key);
  assert.notEqual(seatSetup(state,3.5,-6),key);
  assert.equal(seatSetup(state,3.5,null),null);
  assert.equal(seatSetup(state,0,0),null);
});
test('Measured seat uses only a fresh matching EQ signature when PEQ is enabled',()=>{
  const {seatCurve}=window.X8LevelModel;
  const state={peqEnable:1,peqSelect:0,msgCount:7};
  const band={type:4,fc:120,gain:-1,q:1};
  const row={preamp:-2,autoPre:0,filters:[band]};
  const peq={...state,peq:[row]};
  const v={state,peq,eqAt:1000};
  const key=seatCurve(v,3000);
  assert.ok(key);
  assert.equal(seatCurve(v,31000),null);
  assert.equal(seatCurve(v,999),null);
  assert.equal(seatCurve({...v,eqError:'no'},3000),null);
  for(const change of [null,{...peq,msgCount:6},{...peq,peqSelect:1},{...peq,peqEnable:0},
      {...peq,peq:[{...row,invalid:1}]},{...peq,peq:[{...row,preamp:undefined}]}]){
    assert.equal(seatCurve({...v,peq:change},3000),null);
  }
  assert.equal(seatCurve({state:{peqEnable:0}},3000),'off');
  const edited=patch=>seatCurve({...v,peq:{...peq,peq:[{...row,...patch}]}},3000);
  assert.equal(edited({name:'Other'}),key);
  for(const patch of [{preamp:-3},{autoPre:1},{filters:[{...band,gain:.5}]}]){
    assert.notEqual(edited(patch),key);
  }
});
test('T5 32 ohm per-ear equivalents with no stereo correction',()=>{
  near(t5(1,'mW').lo,100);
  near(t5(.01,'mW').lo,80);
  near(t5(Math.sqrt(320),'mV').lo,80);
  near(t5(Math.sqrt(32000),'mV').mw,1);
  assert.equal(t5(-1,'mV').error,'input');
  assert.equal(t5(0,'mW').error,'input');
  assert.equal(t5(Infinity,'mW').error,'input');
  assert.equal(t5(500,'mW').error,'range');
});
test('Candidate X8 scale gives display dB only at nonzero volume indices',()=>{
  near(scaleDb(1),-99.5);
  near(scaleDb(75),-62.5);
  near(scaleDb(140),-30);
  near(scaleDb(200),0);
  for(const invalid of [-1,0,0.5,60.3,201,Infinity,NaN,'75',null,undefined])assert.equal(scaleDb(invalid),null);
});
test('Follow strictly inside two increasing observed points, never extrapolate',()=>{
  const a={index:60,db:-45},b={index:80,db:-33};
  near(interpolate([a,b],60),-45);
  near(interpolate([a,b],75),-36);
  near(interpolate([a,b],80),-33);
  for(const idx of [59,81,60.5,null,NaN,'70'])assert.equal(interpolate([a,b],idx),null);
  for(const points of [[],[a],[a,a],[b,a],[a,{...b,db:-46}],[{index:0,db:-70},b],[a,{...b,index:201}],[null,b]]){
    assert.equal(interpolate(points,70),null);
  }
});

test('Setup comparison preserves absent values and follows each reported processing change',()=>{
  const {processingKey}=window.X8LevelModel;
  const state={version:31,input:0,output:1,volume:20,peqEnable:1,peqSelect:0};
  const details=['color_bass_gain','color_mid_gain','color_treble_gain','loudness_bass_gain',
    'loudness_treble_gain','loudness_threshold_gain','scene_value'];
  assert.equal(JSON.parse(processingKey(state)).length,20);
  const reported={...state,...Object.fromEntries(details.map(k=>[k,0]))};
  for(const key of details){
    assert.notEqual(processingKey({...state,[key]:0}),processingKey(state));
    assert.notEqual(processingKey({...reported,[key]:key==='loudness_threshold_gain'?-1:1}),processingKey(reported));
    assert.notEqual(processingKey({...reported,[key]:undefined}),processingKey(reported));
  }
  assert.equal(processingKey({...reported,volume:65,msgCount:40}),processingKey(reported));
});
test('Active preset comparison survives volume refreshes and ignores labels and unrelated slots',()=>{
  const watch=window.X8LevelModel.presetWatch();
  const band={type:4,fc:250,gain:-1,q:1};
  const row={name:'Morning',filters:[band],preamp:-3,autoPre:0};
  const state={peqEnable:1,peqSelect:0};
  const check=(update={},other=row)=>watch({state,peq:{...state,peq:[{...row,...update},other]}});
  assert.equal(watch({state}),true);
  assert.equal(check(),true);
  assert.equal(watch({state,peq:null}),true);
  assert.equal(check({name:'renamed'},{...row,preamp:-2}),true);
  for(const update of [{preamp:-4},{autoPre:1},{filters:[]},{invalid:1},
      ...['type','fc','gain','q'].map(key=>({filters:[{...band,[key]:band[key]+1}]}))]){
    assert.equal(check(update),false);
    assert.equal(watch({state,peq:null}),false);
    assert.equal(check(),true);
  }
  assert.equal(watch({state,eqError:'unavailable'}),false);
  assert.equal(check(),true);
  assert.equal(window.X8LevelModel.presetWatch()({state,peq:{peq:[{invalid:1}]}}),false);
  const onlyBank=window.X8LevelModel.presetWatch();
  const bank=peqEnable=>onlyBank({state:{},peq:{peqEnable,peqSelect:0,peq:[row]}});
  assert.equal(bank(0),true);
  assert.equal(bank(1),false);
  assert.equal(bank(0),true);
});
