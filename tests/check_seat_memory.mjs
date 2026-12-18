import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window={};
await import('../android/assets/level-model.js');
await import('../android/assets/seat-memory.js');
const M=window.X8LevelModel;
const memory=window.X8SeatMemory;

function fixture(peqEnable=1){
  const time=Date.now(),bridge={raw:'',reads:0,writes:0};
  window.X8={
    getSeatReference(){bridge.reads++;return bridge.raw;},
    setSeatReference(text){bridge.writes++;bridge.raw=text;return true;}
  };
  memory.reload();
  const state={device:'Luxsin-X8',volume:136,version:31,input:1,output:0,pcm:2,
    xlr:0,dacGain:0,dacVolumeDirect:0,dsp_enable:1,audio_enable:1,audioFormat:'PCM 96 kHz',
    balance:0,peqEnable,peqSelect:0,msgCount:13,color_bass_gain:-4};
  const preset={name:'Private preset',preamp:-3,autoPre:0,
    filters:[{type:4,fc:1637,gain:-3.5,q:1}]};
  const v={connected:true,live:true,state,ip:'192.168.0.1',checked:time,observed:time,
    peq:peqEnable?{peqEnable,peqSelect:0,msgCount:13,peq:[preset]}:null,eqAt:time};
  const ref={setup:M.seatSetup(state,3.5,-6),curve:M.seatCurve(v,time),reading:65.4,refVol:-32};
  return {bridge,v,ref};
}

test('one opt-in measurement survives reconnect, follows dB and caches outside the render loop',()=>{
  const {bridge,v,ref}=fixture();
  assert.equal(memory.stored(),false);
  assert.equal(memory.save(v,ref,3.5,-6),true);
  const data=JSON.parse(bridge.raw);
  assert.deepEqual(Object.keys(data).sort(),['reading','refVol','schema','signature']);
  assert.match(data.signature,/^[0-9a-f]{16}$/);
  assert.deepEqual([data.schema,data.reading,data.refVol],[1,65.4,-32]);
  assert.equal(memory.reload(),true);
  const next=structuredClone(v);
  next.ip='192.168.0.56';
  next.state.screenLight=0;
  next.state.volume=130;
  next.state.msgCount=next.peq.msgCount=20;
  next.peq.peq[0].name='Updated label';
  for(let i=0;i<32;i++)assert.deepEqual(memory.restore(next,3.5,-6),ref);
  assert.ok(Math.abs(M.seat({...ref,vol:M.scaleDb(next.state.volume)}).lo-62.4)<1e-6);
  assert.equal(bridge.reads,2);
  assert.equal(bridge.writes,1);
  assert.equal(memory.forget(),true);
  assert.equal(bridge.raw,'');
  assert.equal(memory.restore(v,3.5,-6),null);
});

test('XLR only, bound to settings and a fresh matching preset, blocked during previews or writes',()=>{
  const {bridge,v,ref}=fixture();
  assert.ok(memory.save(v,ref,3.5,-6));
  function reject(base){
    assert.equal(memory.save(base,ref,3.5,-6),false,JSON.stringify(base.state));
    assert.equal(memory.restore(base,3.5,-6),null);
  }
  for(const patch of [{input:0},{version:32},{device:'X9'},{output:2},{output:1},{output:3},
      {volume:0},{volume:201},{dacVolumeDirect:1},{dacVolumeDirect:undefined},{dacGain:1},
      {audioFormat:'PCM 44.1 kHz'},{audioFormat:undefined},{pcm:3},{xlr:1},{dsp_enable:0},
      {color_bass_gain:0},{balance:1},{crossfeed_custom_gain:10},{crossfeed_custom_fc:600},
      {hearing_enable:1},{hearing_select:1},{hdmiType:3},{hdmimutepolar:1},
      {peqEnable:0},{peqSelect:1},{msgCount:14}]){
    reject({...v,state:{...v.state,...patch}});
  }
  const now=Date.now();
  for(const patch of [{connected:false},{live:false},{demo:true},{checked:now-4500},
      {observed:now-30000},{observed:NaN},{checked:now+60000},{diagnostic:{running:true}},
      {peq:null},{eqAt:now-30000},{eqError:'timeout'},{previewActive:true},{peqAction:'verifying'},
      {liveEqAction:'sending'},{volumeAction:'sending'},{controlAction:'sending'}])reject({...v,...patch});
  for(const [metres,db] of [[3.4,-6],[3.5,0],[3.5,null]])assert.equal(memory.restore(v,metres,db),null);
  for(const change of [{invalid:1},{autoPre:1},{preamp:0},{filters:[]}]){
    const edited=structuredClone(v);
    Object.assign(edited.peq.peq[0],change);
    reject(edited);
  }
  v.peq.peq[0].filters[0].q=1.1;
  reject(v);
  assert.equal(bridge.writes,1);
});

test('PEQ off needs no preset, only standard X8 readings can be saved',()=>{
  const {bridge,v,ref}=fixture(0);
  for(const change of [{reading:NaN},{reading:131},{reading:-1},{refVol:-32.2},
      {refVol:-31.5},{refVol:null},{curve:'stale'},{setup:'stale'}]){
    assert.equal(memory.save(v,{...ref,...change},3.5,-6),false);
  }
  assert.equal(bridge.writes,0);
  assert.ok(memory.save(v,ref,3.5,-6));
  assert.deepEqual(memory.restore(v,3.5,-6),ref);
  v.state.volume=1;
  assert.equal(memory.restore(v,3.5,-6),null);
});

test('device replacement, malformed preferences, bridge errors and changed readings fail closed',()=>{
  const {bridge,v,ref}=fixture();
  assert.ok(memory.save(v,ref,3.5,-6));
  const valid=JSON.parse(bridge.raw);
  window.X8.setSeatReference=()=>false;
  assert.equal(memory.forget(),false);
  assert.deepEqual(memory.restore(v,3.5,-6),ref);
  bridge.raw=JSON.stringify({...valid,reading:63});
  memory.reload();
  assert.equal(memory.restore(v,3.5,-6),null);
  for(const raw of ['',null,'{bad','x'.repeat(257),...[
      {reading:'65'},{refVol:-100},{refVol:-0.1},{reading:140},{schema:2},{signature:'bad'},
      {extra:'ignored'}].map(change=>JSON.stringify({...valid,...change}))]){
    bridge.raw=raw;
    assert.equal(memory.reload(),false);
    assert.equal(memory.restore(v,3.5,-6),null);
  }
  window.X8={getSeatReference(){throw Error();},setSeatReference(){throw Error();}};
  for(const bridge of [window.X8,undefined]){
    window.X8=bridge;
    assert.equal(memory.reload(),false);
    assert.equal(memory.forget(),false);
    assert.equal(memory.save(v,ref,3.5,-6),false);
  }
});
