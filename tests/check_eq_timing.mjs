// Isolated monotonic clock, native replies and local state. No device access.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const asset=name=>readFileSync(new URL('../android/assets/'+name+'.js',import.meta.url),'utf8');
const native={preflightMs:6,writeMs:8,readbackMs:4,timeout:false,lostReply:false,mismatch:false,readbackOk:true};
const plain=value=>JSON.parse(JSON.stringify(value));
function rig(){
  let clock=0,seq=0;
  const writes=[], reads=[], timers=new Map();
  const window={performance:{now:()=>clock},X8:{
    saveAddress(){return true;},stop(){},
    read(host,kind,id){reads.push({kind,id});},
    liveEq(host,id,raw){writes.push({id,request:JSON.parse(raw)});}
  }};
  const context=vm.createContext({
    window,document:{hidden:false,addEventListener(){}},
    setTimeout(fn,delay){timers.set(++seq,{fn,delay});return seq;},
    clearTimeout(id){timers.delete(id);}
  });
  for(const module of ['eq-match','live-model','eq-timing','monitor'])
    vm.runInContext(asset(module),context);
  const monitor=window.Monitor;
  const state={device:'Luxsin-X8',version:31,volume:82,input:0,output:2,msgCount:12,
    dacGain:0,dacVolumeDirect:0,audioFormat:'PCM 48 kHz',dsp_enable:1,audio_enable:1,peqEnable:1,peqSelect:0};
  const preset={name:'Sensitive preset name',preamp:-3,canDel:1,autoPre:0,
    filters:[{type:4,fc:500,gain:-2,q:1}]};
  const bank={peqEnable:1,peqSelect:0,msgCount:12,peq:[preset]};
  function connect(){
    monitor.connect('10.1.1.2',false);
    window.x8Reply(reads.at(-1).id,true,state);
    monitor.eq(true);
    window.x8Reply(reads.at(-1).id,true,bank);
    assert(monitor.canLiveEq());
  }
  return {window,monitor,connect,state,bank,preset,writes,clock:n=>{clock=n;},timers};
}

test('Partial stages, rolling medians and nearest-rank P95 exclude aborted samples',()=>{
  const {window,clock}=rig();
  const t=window.X8EQTiming();
  assert.equal(t.summary().total.median,null);
  clock(10);
  for(let i=1;i<=20;++i)t.record(t.start(8),'sent',native,10+i);
  const m=t.summary();
  assert.deepEqual(plain(m.total),{count:20,median:13,p95:21});
  assert.equal(m.roundTrip.median,11);
  assert.equal(m.release.p95,2);
  assert.equal(m.write.median,8);
  t.record(t.start(),'timeout',{lostReply:true},9010);
  t.record(t.start(),'failed',{mismatch:true},123);
  t.record(t.start(),'interrupted');
  const errors=t.summary();
  assert.equal(errors.count,23);
  for(const name of ['lost','mismatch','timeout','interrupted'])assert.equal(errors[name],1);
  assert.deepEqual(errors.total,m.total);
  for(let i=0;i<64;++i)t.record(t.start(),'sent',
    {...native,preflightMs:-1,writeMs:'<label>',readbackMs:0},40);
  const recent=t.summary();
  assert.equal(recent.count,64);
  assert.equal(recent.ok,64);
  assert.equal(recent.timeout,0);
  assert.equal(recent.preflight.count,0);
  assert.equal(recent.write.count,0);
  assert.equal(recent.readback.median,0);
  assert.equal(recent.total.count,0);
  assert.equal(recent.roundTrip.p95,30);
});

test('Review and restore use one dispatch each. Duplicate and late replies cannot add samples',()=>{
  const {window,monitor,clock,state,bank,preset,writes,connect}=rig();
  connect();
  clock(109);
  assert(monitor.liveEq({op:'audition',preset},100));
  assert.equal(monitor.liveEq({op:'restore'}),false);
  assert.equal(monitor.eqTiming().count,0);
  assert.deepEqual(Object.keys(writes[0].request).sort(),['bank','op','preset','state']);
  clock(130);
  for(let i=0;i<2;++i)window.x8Reply(writes[0].id,true,{state,bank},native);
  const m=monitor.eqTiming();
  assert.equal(m.count,1);
  assert.equal(m.total.median,30);
  assert.equal(m.release.median,9);
  assert.equal(m.roundTrip.median,21);
  assert.equal(m.preflight.median,6);
  assert.equal(m.readback.median,4);
  assert(!JSON.stringify(m).includes('Sensitive preset name'));
  assert(monitor.liveEq({op:'restore'}));
  window.x8Lifecycle(false);
  window.x8Reply(writes[1].id,true,{state,bank},native);
  assert.equal(monitor.eqTiming().interrupted,1);
  assert.equal(monitor.eqTiming().ok,1);
  assert.equal(writes.length,2);
  monitor.stop();
  assert.equal(monitor.eqTiming(),null);
  window.x8Lifecycle(true);
  connect();
  assert.equal(monitor.eqTiming().count,0);
  monitor.connect('',true);monitor.eq(true);
  assert(monitor.liveEq({op:'restore'}));
  assert.equal(monitor.eqTiming(),null);
  assert.equal(writes.length,2);
});

test('Client watch timeout, native reply loss, and rejected packets stay out of timing distributions',()=>{
  for(const mode of ['deadline','loss','rejected','bank']){
    const {window,monitor,connect,state,bank,timers,writes,preset}=rig();
    connect();assert(monitor.liveEq({op:'audition',preset}));
    const id=writes[0].id;
    if(mode==='deadline')[...timers.values()].find(t=>t.delay===9000).fn();
    else if(mode==='rejected')window.x8Reply(id,true,{state:{...state,volume:2},bank},native);
    else if(mode==='loss')window.x8Reply(id,false,'timeout',{...native,lostReply:true,timeout:true});
    else window.x8Reply(id,false,'changed',{...native,readbackOk:false,mismatch:true});
    window.x8Reply(id,true,{state,bank},native);
    const data=monitor.eqTiming();
    assert.equal(data.count,1);
    assert.equal(data.ok,0);
    assert.equal(data.write.count,0);
    assert.equal(data.timeout,Number(mode==='deadline'||mode==='loss'));
    assert.equal(data.lost,Number(mode==='loss'));
    assert.equal(data.mismatch,Number(mode==='rejected'||mode==='bank'));
    assert.equal(writes.length,1);
  }
});
