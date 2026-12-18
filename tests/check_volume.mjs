// Offline volume contract with fake native calls and a deterministic clock.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const code=readFileSync(new URL('../android/assets/monitor.js',import.meta.url),'utf8');
const ip='192.168.1.50';
const state=(patch={})=>({device:'Luxsin-X8',version:31,input:1,output:0,volume:75,
  msgCount:11,dacVolumeDirect:0,dacGain:1,peqEnable:0,peqSelect:0,...patch});
const preset={peqEnable:0,peqSelect:0,msgCount:11,peq:[{name:'Test',filters:[]}]};
function rig(){
  const reads=[],writes=[],stops=[],jobs=new Map();
  let clock=100000,id=0,visibility;
  function tick(ms=0){
    const end=clock+ms;
    for(let i=0;i<100;i++){
      const next=[...jobs.values()].sort((a,b)=>a.at-b.at)[0];
      if(!next||next.at>end){clock=end;return;}
      jobs.delete(next.n);
      clock=next.at;
      next.fn();
    }
    assert.fail('busy loop');
  }
  const document={hidden:false,addEventListener(event,fn){visibility=fn;}};
  const window={X8:{
    saveAddress:host=>host===ip,
    stop:()=>stops.push(clock),
    read(host,kind,id){reads.push({kind,host,id});},
    stepVolume(host,id,text){writes.push({kind:'volume',host,id,expected:JSON.parse(text)});},
    enablePeq(host,id){writes.push({kind:'peq',host,id});}
  }};
  vm.runInNewContext(code,{window,document,Date:{now:()=>clock},
    setTimeout(fn,delay){const n=++id;jobs.set(n,{n,fn,at:clock+delay});return n;},
    clearTimeout(n){jobs.delete(n);}
  });
  const m=window.Monitor;
  const answer=(data,ok=true)=>window.x8Reply(reads.at(-1).id,ok,data);
  const done=(data,ok=true)=>window.x8Reply(writes.at(-1).id,ok,data);
  return {m,v:m.view,bridge:window.X8,reads,writes,stops,answer,done,tick,
    live(patch){m.connect(ip,false);answer(state(patch));},
    reply:window.x8Reply,hide(value){document.hidden=value;visibility();},
    native:window.x8Lifecycle};
}
const blocked=(r,dir)=>{
  const n=r.writes.length;
  assert.equal(r.m.canStepVolume(dir),false);
  assert.equal(r.m.stepVolume(dir),false);
  assert.equal(r.writes.length,n);
};

test('No writes in demo, stale sessions or with an incomplete or malformed route',()=>{
  const r=rig();
  blocked(r,1);
  r.m.connect('',true);blocked(r,-1);assert.equal(r.reads.length,0);
  r.live();delete r.bridge.stepVolume;blocked(r,1);
  for(const invalid of [{input:6},{input:undefined},{output:4},{output:null},{volume:undefined},
      {volume:-1},{volume:201},{volume:0.5},{volume:'51'},{dacGain:4},{dacVolumeDirect:3},
      {soundStep:-1},{soundStep:4},{soundStep:1.5},{soundStep:null},{soundStep:true},{soundStep:'2'},
      {msgCount:null},{version:-1},{device:'Luxsin-X9'}]){
    const x=rig();x.live(invalid);blocked(x,1);blocked(x,-1);
  }
  for(const interrupt of [x=>x.m.refresh(),x=>x.m.eq(true),x=>x.m.stop(),x=>x.m.runCheck(),
       x=>x.hide(true),x=>x.native(false),x=>x.tick(4500),
       x=>{x.tick(1000);x.answer('offline',false);},x=>{x.tick(1000);x.answer(12);},
       x=>{for(let n=0;n<29;n++){x.tick(1000);x.answer(11);}x.tick(1000);}]){
    const x=rig();x.live();assert(x.m.canStepVolume(1));interrupt(x);blocked(x,1);
  }
});

test('Only primitive ±1 at a valid boundary, never an absolute target',()=>{
  const r=rig();r.live();
  for(const value of [undefined,null,0,-2,2,25,1.5,'1',true,Infinity,NaN,{},[1]])blocked(r,value);
  for(const [volume,direction] of [[0,1],[200,-1],[199,1],[1,-1]]){
    const x=rig();x.live({volume,msgCount:undefined,dacGain:undefined,dacVolumeDirect:undefined});
    if(volume===0||volume===200)blocked(x,-direction);
    assert(x.m.stepVolume(direction));
    assert.deepEqual(x.writes[0].expected,{version:31,input:1,output:0,volume,direction});
    assert.equal(x.v().state.volume,volume);
    x.done(state({volume:volume+direction,msgCount:22,dacGain:undefined,dacVolumeDirect:undefined}));
    assert.equal(x.v().state.volume,volume+direction);
    assert.equal(x.v().volumeAction,'');
  }
});

test('Hardware step settings bind the route without multiplying the requested index change',()=>{
  for(const soundStep of [0,1,2,3]){
    for(const reported of [soundStep,(soundStep+1)%4,undefined]){
      const r=rig();r.live({soundStep});
      assert(r.m.stepVolume(1));
      assert.equal(r.writes[0].expected.soundStep,soundStep);
      assert.equal(r.writes[0].expected.direction,1);
      r.done(state({volume:76,soundStep:reported,msgCount:12}));
      if(reported===soundStep){
        assert.equal(r.v().state.volume,76);
        assert.equal(r.v().volumeAction,'');
      }else{
        assert.equal(r.v().state.volume,75);
        assert.equal(r.v().volumeAction,'unconfirmed');
        blocked(r,1);
      }
      assert.equal(r.writes.length,1);
    }
  }
});

test('A gesture preempts one counter poll and commits only the verified hardware state',()=>{
  const r=rig();r.live();r.tick(1000);
  const poll=r.reads.at(-1);assert.equal(poll.kind,'counter');
  assert(r.m.stepVolume(-1));
  assert.equal(r.stops.length,1);
  assert.equal(r.v().volumeAction,'sending');assert.equal(r.v().state.volume,75);
  assert.deepEqual(r.writes,[{host:ip,kind:'volume',id:poll.id+1,
    expected:{version:31,input:1,output:0,volume:75,direction:-1,msgCount:11,dacGain:1,dacVolumeDirect:0}}]);
  r.reply(poll.id,true,29);r.m.runCheck();r.m.refresh();r.m.eq(true);
  blocked(r,-1);blocked(r,1);
  assert.equal(r.m.enablePeq(),false);assert.equal(r.v().diagnostic,null);
  r.tick(1000);assert.equal(r.reads.length,2);
  r.done(state({msgCount:12,volume:74}));
  assert.equal(r.v().state.volume,74);
  assert.equal(r.v().volumeAction,'');
  r.done(state({msgCount:13,volume:99}));r.tick();
  assert.equal(r.v().state.volume,74);
  assert.equal(r.reads.at(-1).kind,'state');
  assert.equal(r.writes.length,1);
});

test('Any mismatched readback or lost ACK refreshes with reads only and keeps the warning',()=>{
  for(const [data,ok] of [[true,true],[null,true],[state(),true],
    ...[{version:32},{input:2},{output:2},{dacGain:undefined},{dacVolumeDirect:1},{soundStep:0},
        {volume:77},{volume:'76'},{msgCount:1.5}].map(p=>[state({volume:76,...p}),true]),
    ...['changed','unconfirmed','denied','timeout','offline','busy','missing'].map(s=>[s,false])]){
    const r=rig();r.live();r.m.stepVolume(1);
    if(data==='missing')r.tick(9000);else r.done(data,ok);
    const expected=data==='changed'?'changed':'unconfirmed';
    assert.equal(r.v().volumeAction,expected);assert(!r.v().live);
    assert.equal(r.v().state.volume,75);blocked(r,1);
    r.tick();assert.equal(r.reads.at(-1).kind,'state');
    r.done(state({volume:199}));assert.equal(r.v().state.volume,75);
    r.answer(state({volume:76,msgCount:12}));
    assert.equal(r.v().volumeAction,expected);
    assert.equal(r.v().state.volume,76);
    r.tick(1000);r.answer(12);assert.equal(r.writes.length,1);
    assert(r.m.stepVolume(-1));
    r.done(state({volume:75,msgCount:13}));assert.equal(r.v().volumeAction,'');
  }
});

test('Identity changes terminate the session, and late callbacks cannot resurrect it',()=>{
  for(const [payload,ok] of [['wrong_device',false],['invalid_host',false],[state({device:'Other'}),true]]){
    const r=rig();r.live();r.m.stepVolume(1);r.done(payload,ok);
    r.done(state({volume:76}));r.tick(30000);
    assert(!r.v().connected&&!r.v().state);
    assert.equal(r.reads.length,1);assert.equal(r.writes.length,1);
  }
});

test('Disconnect and pause drop the in-flight operation, with no automatic write on resume',()=>{
  for(const stop of ['stop','hide','native']){
    const r=rig();r.live();r.m.stepVolume(1);
    if(stop==='stop')r.m.stop();else if(stop==='hide')r.hide(true);else r.native(false);
    r.done(state({volume:76}));r.tick(30000);
    blocked(r,1);assert(!r.v().live);
    if(stop==='stop')r.m.connect(ip,false);else{
      assert.equal(r.v().volumeAction,'unconfirmed');
      if(stop==='hide')r.hide(false);else r.native(true);
    }
    r.done(state({volume:76}));r.answer(state({volume:49}));
    assert.equal(r.v().state.volume,49);
    assert.equal(r.writes.length,1);assert.equal(r.reads.length,2);
  }
});

test('PEQ and diagnostics cannot overlap the knob in either direction',()=>{
  const r=rig();r.live();r.m.eq(true);r.answer(preset);
  assert(r.m.enablePeq());blocked(r,-1);
  r.done(true);blocked(r,1);
  r.tick(250);r.answer(state({peqEnable:1}));blocked(r,-1);
  r.tick();r.answer({...preset,peqEnable:1});
  assert.equal(r.v().peqAction,'');assert.equal(r.writes.length,1);
  r.m.runCheck();r.answer(state());blocked(r,1);
  r.tick();r.answer(11);blocked(r,1);
});

test('Fixed pre-out blocks the dial but does not disable headphone volume',()=>{
  for(const dacVolumeDirect of [1,2]){
    for(const output of [0,1,3]){
      const x=rig();x.live({output,dacVolumeDirect});
      blocked(x,1);blocked(x,-1);
      assert.equal(x.writes.length,0);
    }
    const y=rig();y.live({output:2,dacVolumeDirect});
    assert(y.m.canStepVolume(1));
  }
});

test('A visible curve is discarded on change but only reloaded once after a turn',()=>{
  const r=rig();r.live();r.m.eq(true);r.answer(preset);
  // Let the normal bank refresh throttle expire before touching the knob.
  for(let i=0;i<4;i++){r.tick(1000);r.answer(11);}
  const banks=()=>r.reads.filter(x=>x.kind==='peq').length;
  r.m.volumeGesture(true,r.v());
  for(let step=1;step<=3;step++){
    assert(r.m.stepVolume(-1));
    r.done(state({volume:75-step,msgCount:11+step}));
    assert.equal(r.v().peq,null);
    r.tick(1000);
    // A held finger must not stop normal checks or make stale data live.
    assert.equal(r.reads.at(-1).kind,'counter');
    r.answer(11+step);assert.equal(banks(),1);
  }
  r.m.volumeGesture(false,r.v());r.tick();
  assert.equal(banks(),2);assert.equal(r.reads.at(-1).kind,'peq');
  r.tick(800);assert.equal(r.writes.length,3);
  r.answer({...preset,msgCount:14});r.tick(500);
  assert.equal(r.v().peq.msgCount,14);assert.equal(banks(),2);
  assert.equal(r.writes.length,3);
});

test('Release before a volume reply waits for confirmation, then refreshes exactly once',()=>{
  const r=rig();r.live();r.m.eq(true);r.answer(preset);
  r.m.volumeGesture(true,r.v());assert(r.m.stepVolume(-1));
  r.m.volumeGesture(false,r.v());r.tick(300);
  assert.equal(r.reads.length,2);
  r.done(state({volume:74,msgCount:12}));r.tick();
  assert.equal(r.reads.length,3);assert.equal(r.reads.at(-1).kind,'peq');
  r.answer({...preset,msgCount:12});
  r.m.volumeGesture(true,r.v());r.m.volumeGesture(false,r.v());
  r.tick(500);assert.equal(r.reads.length,3);assert.equal(r.writes.length,1);
});

test('A new turn can interrupt only an automatic preset read and ignores its late reply',()=>{
  const r=rig();r.live();r.m.eq(true);blocked(r,-1);r.answer(preset);
  r.m.volumeGesture(true,r.v());assert(r.m.stepVolume(-1));
  r.done(state({volume:74,msgCount:12}));
  r.m.volumeGesture(false,r.v());r.tick();
  const pending=r.reads.at(-1);assert.equal(pending.kind,'peq');
  r.m.volumeGesture(true,r.v());assert(r.m.stepVolume(-1));
  assert.equal(r.stops.length,1);
  r.reply(pending.id,true,{...preset,msgCount:12});
  assert.equal(r.v().peq,null);
  r.done(state({volume:73,msgCount:13}));
  r.m.volumeGesture(false,r.v());r.tick();
  assert.equal(r.reads.length,4);assert.equal(r.reads.at(-1).kind,'peq');
  r.answer({...preset,msgCount:13});
  assert.equal(r.v().peq.msgCount,13);assert.equal(r.writes.length,2);
});

test('A lost gesture on pause cannot hold bank reads after resume or reconnect',()=>{
  const r=rig();r.live();r.m.eq(true);r.answer(preset);
  const original=r.v();
  r.m.volumeGesture(true,original);
  r.hide(true);r.hide(false);r.answer(state());r.tick();
  assert.equal(r.reads.at(-1).kind,'peq');r.answer(preset);
  r.live();r.m.eq(true);r.answer(preset);
  r.m.volumeGesture(true,original); // Stale pointer event from another session.
  assert(!r.v().turning);
  r.m.volumeGesture(true,r.v());r.m.volumeGesture(false,original);
  assert(r.v().turning);
  r.m.volumeGesture(false,r.v());assert.equal(r.writes.length,0);
});
