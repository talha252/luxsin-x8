// Offline contract tests against the actual dashboard asset, Node 20+.
// No fetch, sockets, hardware or wall-clock sleeps. The Java transport has its own fixtures.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';

const code = readFileSync(new URL('../android/assets/monitor.js', import.meta.url), 'utf8');
const address = '10.0.0.7';
const state = (msgCount=199, delta={}) => ({
  device:'Luxsin-X8', version:123, input:1, output:2, volume:51, msgCount,
  audioFormat:'PCM 48 kHz', screenLight:2, peqEnable:1, peqSelect:0, ...delta
});
const presets = (msgCount=199) => ({
  msgCount, peqSelect:0, peqEnable:1, peq:[{name:'Flat',preamp:0,filters:[]}]
});

function rig({bridge=true,hidden=false,control=true}={}) {
  const tasks = new Map(), reads = [], saves = [], paints = [], stops = [];
  const writes=[];
  let clock = 10_000_000, handle = 0, visibility;
  function tick(ms=0) {
    const until = clock + ms;
    for(let n=0;n<500;n++) {
      const next = [...tasks.values()].sort((a,b)=>a.when-b.when || a.id-b.id)[0];
      if(!next || next.when>until) { clock=until; return; }
      tasks.delete(next.id);
      clock=next.when;
      next.callback();
    }
    assert.fail('Poller entered a busy loop');
  }
  const document = {
    hidden,
    addEventListener(kind, callback) {
      assert.equal(kind,'visibilitychange');
      visibility = callback;
    }
  };
  const window = {onMonitorChange:(v,what)=>paints.push(what)};
  if (bridge) window.X8 = {
    saveAddress(host) { saves.push(host); return host===address; },
    stop() { stops.push(clock); },
    read(host,kind,id) { reads.push({host,kind,id,at:clock}); }
  };
  if(bridge&&control)window.X8.enablePeq=(host,id,text)=>{
    writes.push({host,id,expected:JSON.parse(text)});
  };
  vm.runInNewContext(code,{
    window,document,Date:{now:()=>clock},
    setTimeout(callback,delay) {
      const id=++handle;
      tasks.set(id,{callback,when:clock+delay,id});
      return id;
    },
    clearTimeout(id) { tasks.delete(id); }
  },{filename:'monitor.js'});
  const m = window.Monitor;
  const current = () => reads.at(-1);
  function answer(kind, data, ok=true) {
    assert.equal(current()?.kind,kind,'expected in-flight '+kind);
    assert.equal(m.view().busy,true,'no active request');
    window.x8Reply(current().id,ok,data);
  }
  function idle(duration) {
    const count=reads.length;
    tick(duration);
    assert.equal(reads.length,count,'unexpected native read');
  }
  function live() {
    m.connect(address,false);
    answer('state',state());
    assert.equal(m.view().live,true);
  }
  function verifyReads() {
    for(const [i,read] of reads.entries()) {
      assert.equal(read.host,address);
      assert(['state','counter','peq'].includes(read.kind));
      assert(Number.isSafeInteger(read.id) && read.id>0);
      if(i) assert(read.id>reads[i-1].id,'request IDs must be unique');
    }
  }
  return {
    m, v:m.view, reads, writes, paints, saves, stops, tick, idle, answer, live, current, verifyReads,
    hide(on) { document.hidden=on; visibility(); },
    native:window.x8Lifecycle,reply:window.x8Reply,networkBack:()=>window.x8NetworkBack()
  };
}

test('No reads before connect, after invalid address, or without a native bridge',()=>{
  for (const bridge of [true,false]) {
    const r=rig({bridge});
    r.idle(60000);
    r.m.connect(bridge?'not-an-address':address,false);
    assert(!r.v().connected && r.v().reason);
    r.idle(60000);
    assert.deepEqual(r.reads,[]);
  }
});

test('Counter 199, unchanged value, increment and reset to zero',()=>{
  const r=rig();
  r.live();
  assert.deepEqual(r.saves,[address]);
  assert.equal(r.v().state.msgCount,199);
  r.idle(999);
  r.tick(1);
  r.idle(36);
  r.answer('counter',199);
  assert.equal(r.v().latency,36);
  assert.equal(r.v().checked-r.v().observed,1036);
  r.tick(1000);
  r.answer('counter',200);
  r.tick();
  r.answer('state',state(200,{screenLight:1}));
  assert.equal(r.v().state.screenLight,1);
  assert(r.v().events.some(e=>/brightness/i.test(e.message)));
  r.tick(1000);
  r.answer('counter',0);
  r.tick();
  r.answer('state',state(0));
  assert.equal(r.v().state.msgCount,0);
  assert.deepEqual(r.reads.map(x=>x.kind),['state','counter','counter','state','counter','state']);
  r.verifyReads();
});

test('State refresh after 30 seconds even when the counter is stuck',()=>{
  const r=rig();
  r.live();
  for(let i=1;i<30;i++) {r.tick(1000); r.answer('counter',199);}
  r.tick(1000);
  r.answer('state',state(199,{input:4}));
  assert.equal(r.v().state.input,4);
  assert.equal(r.reads.filter(x=>x.kind==='peq').length,0);
});

test('A burst of refreshes coalesces behind one native read and one EQ request',()=>{
  const r=rig();
  r.live();
  r.tick(1000);
  for(let i=0;i<8;i++) {r.m.refresh(); r.m.eq(true);}
  assert.equal(r.reads.length,2);
  r.answer('counter',199);
  r.tick();
  r.answer('state',state());
  r.tick();
  assert(r.v().eqLoading);
  r.answer('peq',presets());
  assert.equal(r.v().peq.peq[0].name,'Flat');
  assert(!r.v().eqLoading);
  r.m.eq(false);
  r.tick(1000);
  r.answer('counter',199);
  assert.deepEqual(r.reads.map(x=>x.kind),['state','counter','state','peq','counter']);
  r.verifyReads();
});

test('Invalid PEQ never overwrites a valid dashboard state, manual retry succeeds',()=>{
  const r=rig();
  r.live();
  r.m.eq(true);
  r.answer('peq',{peq:'bogus'});
  assert(r.v().live && r.v().eqError && !r.v().peq);
  assert.equal(r.v().state.msgCount,199);
  r.m.refreshEq();
  r.answer('peq',presets());
  assert(r.v().eqAt>0 && !r.v().eqError);
  r.m.refreshEq();
  r.answer('peq','unsupported',false);
  assert(!r.v().peq && r.v().eqError && r.v().live);
  assert.equal(r.v().eqAt,0);
  for(let n=1;n<=35;n++){
    r.tick(1000);
    if(n===30) r.answer('state',state()); else r.answer('counter',199);
  }
  assert.equal(r.reads.filter(x=>x.kind==='peq').length,3,'steady error must not keep polling');
  r.m.eq(false);
  r.tick(1000);
  r.answer('counter',199);
});

test('A new counter in the EQ snapshot forces state reconciliation',()=>{
  const r=rig();
  r.live();
  r.m.eq(true);
  r.answer('peq',presets(202));
  assert.equal(r.v().eqAt,0);
  assert.equal(r.v().peq,null);
  r.tick();
  r.answer('state',state(202));
  assert.equal(r.v().state.msgCount,202);
  r.m.eq(false);
  r.tick(1000);
  r.answer('counter',202);
});

test('Loss of connection keeps previous data stale, backs off and revalidates',()=>{
  const r=rig();
  r.live();
  const original=r.v().observed;
  r.tick(1000);
  r.answer('counter','offline',false);
  // The first dropped reply is repeated quietly before a loss is reported.
  assert(r.v().live && !r.v().reason);
  r.tick(400);
  r.answer('state','offline',false);
  const failures=r.v().events.length;
  const delays=[2000,4000,8000,15000,15000];
  for(const [n,delay] of delays.entries()){
    assert(!r.v().live && r.v().connected && r.v().reason);
    assert.equal(r.v().observed,original);
    assert.equal(r.v().events.length,failures);
    r.idle(delay-1);
    r.tick(1);
    if(n<delays.length-1)r.answer('state','offline',false);
  }
  r.answer('state',state(201,{output:0}));
  assert(r.v().live && !r.v().reason);
  assert.equal(r.v().state.output,0);
  r.tick(1000);
  r.answer('counter',201);
  r.verifyReads();
});

test('No native completion expires at 9 s, a reply for the timed-out ID is ignored',()=>{
  const r=rig();
  r.live();
  r.tick(1000);
  const old=r.current();
  r.idle(8999);
  assert(r.v().busy && r.v().live);
  r.tick(1);
  assert(!r.v().busy && !r.v().live && r.v().reason);
  r.tick(2000);
  const paints=r.paints.length;
  r.reply(old.id,true,9999);
  assert.equal(r.paints.length,paints);
  assert(r.v().busy && !r.v().live);
  r.answer('state',state(1));
  assert.equal(r.v().state.msgCount,1);
});

test('Disconnect during a read clears state and ignores late replies across sessions',()=>{
  const r=rig();
  r.live();
  r.m.refresh();
  const old=r.current();
  r.m.stop();
  assert.equal(r.stops.length,1);
  r.reply(old.id,true,state(210));
  r.idle(60000);
  assert(!r.v().connected && !r.v().state && !r.v().busy && !r.v().events.length);
  r.m.connect(address,false);
  r.reply(old.id,true,state(220));
  assert(!r.v().state && r.v().busy);
  r.answer('state',state(225));
  r.reply(old.id,true,state(221));
  assert.equal(r.v().state.msgCount,225);
  r.verifyReads();
});

test('Backgrounding cancels polling until document and native activity are both visible',()=>{
  const r=rig();
  r.live();
  r.m.eq(true);
  const old=r.current();
  r.native(false);
  r.hide(true);
  r.reply(old.id,true,presets());
  assert(!r.v().live && !r.v().peq && !r.v().busy);
  r.native(true);
  r.idle(90000);
  r.hide(false);
  r.native(true);
  assert.equal(r.reads.length,3);
  r.reply(old.id,true,presets());
  assert(!r.v().peq);
  r.answer('state',state());
  r.tick();
  r.answer('peq',presets());
  assert(r.v().live && r.v().peq);
  r.hide(true);
  r.idle(60000);
  r.hide(false);
  r.answer('state',state());
  r.verifyReads();
});

test('An invalid initial response or explicit wrong-device error stops polling',()=>{
  for(const payload of [null, state(100,{device:'Luxsin-X9'}), state(100,{version:'unknown'})]){
    const r=rig();
    r.m.connect(address,false);
    r.answer('state',payload);
    assert(!r.v().state && !r.v().connected && r.v().reason);
    r.idle(60000);
  }
  const r=rig();
  r.live();
  r.m.refresh();
  r.answer('state','wrong_device',false);
  assert(!r.v().state && !r.v().connected && !r.v().events.length);
  r.idle(60000);
});

test('Failed first connect times out and remains idle until explicitly retried',()=>{
  const r=rig();
  r.m.connect(address,false);
  r.tick(9000);
  assert(!r.v().connected && r.v().reason && !r.v().state);
  r.idle(60000);
  r.live();
});

test('Demo mode neither saves addresses nor calls the native reader',()=>{
  const r=rig();
  r.m.connect('',true);
  assert.equal(r.stops.length,1);
  r.m.refresh();r.m.eq(true);r.m.refreshEq();
  r.hide(true);r.native(false);r.hide(false);r.native(true);
  r.idle(60000);
  assert(r.v().demo && r.v().connected && !r.v().live && r.v().peq);
  assert.deepEqual(r.reads,[]);
  assert.deepEqual(r.saves,[]);
  r.m.stop();
  r.m.connect(address,false);
  const old=r.current();
  r.m.connect('',true);
  assert.equal(r.stops.length,3);
  r.reply(old.id,true,state(999));
  r.idle(60000);
  assert(r.v().demo && r.v().state.msgCount!==999);
  assert.equal(r.reads.length,1);
});

test('Event history stays bounded across repeated volume changes',()=>{
  const r=rig();
  r.live();
  for(let n=0;n<50;n++) {
    r.m.refresh();
    r.answer('state',state(n,{volume:n}));
  }
  assert.equal(r.v().events.length,30);
  assert.equal(r.v().state.volume,49);
  r.verifyReads();
});

test('A counter change during the 4 s cooldown clears old EQ and gets a fresh snapshot',()=>{
  const r=rig();
  r.live();
  r.m.eq(true);
  r.answer('peq',presets());
  r.tick(1000);
  r.answer('counter',200);
  assert.equal(r.v().peq,null);
  r.tick();
  r.answer('state',state(200));
  for(let n=0;n<2;n++) { r.tick(1000); r.answer('counter',200); }
  r.tick(1000);
  r.answer('peq',presets(200));
  assert.equal(r.v().peq.msgCount,200);
  r.tick(1000);
  r.answer('counter','offline',false);
  r.tick(400);
  r.answer('state','offline',false);
  assert.equal(r.v().peq,null);
  assert.equal(r.v().eqAt,0);
});

test('A single dropped read is repeated quietly once, never for a write',()=>{
  for(const code of ['offline','timeout','http']){
    const r=rig();
    r.live();
    const events=r.v().events.length,observed=r.v().observed;
    r.tick(1000);
    r.answer('counter',code,false);
    assert(r.v().live && !r.v().reason);
    assert.equal(r.v().events.length,events);
    // The repeat is a full status read, so a missed counter change cannot hide.
    r.idle(399);
    r.tick(1);
    r.answer('state',state());
    assert(r.v().live && r.v().observed>observed);
    assert.equal(r.v().events.length,events);
    // The allowance resets after success; two drops in a row still report a loss.
    r.tick(1000);
    r.answer('counter',code,false);
    assert(r.v().live);
    r.tick(400);
    r.answer('state',code,false);
    assert(!r.v().live && r.v().reason);
    assert.equal(r.writes.length,0);
  }
});

test('A returning network triggers an immediate read only for a lost session',()=>{
  const r=rig();
  r.live();
  // Live session: no extra read.
  r.tick(500);
  const count=r.reads.length;
  r.networkBack();
  assert.equal(r.reads.length,count);
  r.tick(500);
  r.answer('counter','offline',false);
  r.tick(400);
  r.answer('state','offline',false);
  assert(!r.v().live);
  // Back-off would wait 2 s; the network callback reads at once.
  r.networkBack();
  r.tick(0);
  r.answer('state',state());
  assert(r.v().live && !r.v().reason);
  // A disconnected or demo monitor ignores the callback.
  r.m.stop();
  const after=r.reads.length;
  r.networkBack();r.tick(5000);
  assert.equal(r.reads.length,after);
  assert.equal(r.writes.length,0);
});

test('A slow failure near the deadline reports the loss without another wait',()=>{
  const r=rig();
  r.live();
  r.tick(1000);
  const job=r.current();
  r.idle(4000);
  r.reply(job.id,false,'timeout');
  assert(!r.v().live && r.v().reason);
});

test('Repeated mismatched snapshots stop after a single automatic PEQ reconciliation',()=>{
  const r=rig();
  r.live();
  r.m.eq(true);
  for(let n=0;n<2;n++){
    r.answer('peq',presets(202));
    assert.equal(r.v().peq,null);
    r.tick();
    r.answer('state',state());
    if(n===0) {
      for(let j=0;j<3;j++){r.tick(1000);r.answer('counter',199);}
      r.tick(1000);
    }
  }
  assert(r.v().eqError && r.v().live);
  for(let n=0;n<10;n++){r.tick(1000); r.answer('counter',199);}
  r.m.refreshEq();
  r.answer('peq',presets());
  assert(!r.v().eqError && r.v().peq);
});

test('Optional msgCount missing in state causes no repeated full reads',()=>{
  const r=rig();
  const missing=state();
  delete missing.msgCount;
  r.m.connect(address,false);
  r.answer('state',missing);
  r.tick(1000);
  r.answer('counter',0);
  r.tick();
  r.answer('state',missing);
  for(let n=0;n<5;n++) { r.tick(1000); r.answer('counter',0); }
  assert.equal(r.reads.filter(x=>x.kind==='state').length,2);
  r.m.eq(true);
  r.answer('peq',presets(0));
  assert.equal(r.v().peq.msgCount,0);
});

test('Wrong device or address on an EQ read clears all state and queued work',()=>{
  for(const failure of ['wrong_device','invalid_host',{...presets(),device:'Luxsin-X9'}]){
    const r=rig();
    r.live();r.m.eq(true);r.answer('peq',presets());
    r.m.refreshEq();
    const id=r.current().id;
    r.m.refresh();
    r.answer('peq',failure,typeof failure==='object');
    assert(!r.v().connected&&!r.v().live&&!r.v().busy&&r.v().reason);
    assert(!r.v().state&&!r.v().peq&&!r.v().events.length&&!r.v().eqAt);
    r.reply(id,true,presets());
    r.idle(60000);
    assert(!r.v().state&&!r.v().peq);
    r.live();
    r.tick(1000);r.answer('counter',199);
  }
});

test('Conflicting PEQ selection or enable flags get one reconciliation, with or without counters',()=>{
  for(const field of ['peqSelect','peqEnable'])for(const noCounter of [false,true]){
    const r=rig(), a=state(), b=presets();
    b.peq.push({name:'Second',preamp:-2,filters:[]});
    b[field]=1-a[field];
    if(noCounter){delete a.msgCount;delete b.msgCount;}
    r.m.connect(address,false);r.answer('state',a);r.m.eq(true);
    r.answer('peq',b);
    assert(!r.v().peq&&!r.v().eqAt&&!r.v().eqError);
    r.tick();r.answer('state',a);
    // A first known counter after an unnumbered state also requests status.
    for(let i=0;i<3;i++){
      r.tick(1000);r.answer('counter',199);
      if(noCounter&&i===0){r.tick();r.answer('state',a);}
    }
    r.tick(1000);r.answer('peq',b);
    assert(!r.v().peq&&!r.v().eqAt&&r.v().live&&r.v().eqError);
    r.tick();r.answer('state',a);
    for(let i=0;i<6;i++){r.tick(1000);r.answer('counter',199);}
    assert.equal(r.reads.filter(x=>x.kind==='peq').length,2);
    r.m.refreshEq();r.answer('peq',{...b,[field]:a[field]});
    assert(r.v().peq&&r.v().eqAt&&!r.v().eqError);
    r.verifyReads();
  }
});

test('Omitted selectors inherit only an available status value, without defaulting to row zero',()=>{
  for(const source of ['state','bank','neither']){
    const r=rig(), a=state(199,{peqSelect:1,peqEnable:0}), b=presets();
    b.peq.push({name:'Second',preamp:0,filters:[]});
    b.peqSelect=1;b.peqEnable=0;
    if(source!=='state'){delete a.peqSelect;delete a.peqEnable;}
    if(source!=='bank'){delete b.peqSelect;delete b.peqEnable;}
    r.m.connect(address,false);r.answer('state',a);r.m.eq(true);r.answer('peq',b);
    assert.equal(r.v().peq.peqSelect,source==='neither'?undefined:1);
    assert.equal(r.v().peq.peqEnable,source==='neither'?undefined:0);
    assert.equal(r.v().peq.peq.length,2);
  }
});

test('Out-of-range and non-integer indexes cannot select a preset in a nonempty bank',()=>{
  for(const index of [-1,1,65535,0.5,'0',null]){
    for(const source of ['state','bank','both']){
      const r=rig(),a=state(),b=presets();
      if(source!=='bank')a.peqSelect=index;else delete a.peqSelect;
      if(source!=='state')b.peqSelect=index;else delete b.peqSelect;
      r.m.connect(address,false);r.answer('state',a);r.m.eq(true);r.answer('peq',b);
      assert(!r.v().peq&&!r.v().eqAt&&r.v().live);
      r.tick();assert.equal(r.current().kind,'state');
    }
  }
});

test('An empty bank has no selection, and the native 512-row limit is enforced',()=>{
  const r=rig();
  r.live();r.m.eq(true);
  r.answer('peq',{...presets(),peq:[],peqSelect:65535});
  assert.equal(r.v().peq.peq.length,0);
  assert.equal(r.v().peq.peqSelect,undefined);
  assert(r.v().live&&r.v().eqAt&&!r.v().eqError);
  r.tick(1000);r.answer('counter',199);
  const rows=Array(512).fill(presets().peq[0]);
  r.m.refreshEq();r.answer('peq',{...presets(),peq:rows});
  assert.equal(r.v().peq.peq.length,512);
  r.m.refreshEq();r.answer('peq',{...presets(),peq:rows.concat(rows[0])});
  assert(r.v().live&&!r.v().peq&&!r.v().eqAt&&r.v().eqError);
});

test('Check records three fresh reads, numeric summaries only and no extra background EQ calls',()=>{
  const r=rig();
  r.live();r.tick(1000);
  const previous=r.current().id;
  r.m.runCheck();r.m.runCheck();
  r.reply(previous,true,2468);
  assert.equal(r.m.report(),'');
  r.tick(12);r.answer('state',state(199,{audioFormat:'Private track',volume:169}));
  r.tick(16);r.answer('counter',199);
  r.tick(51);r.answer('peq',{...presets(),peq:[{name:'Private name'},{invalid:1}]});
  assert.equal(r.m.report(),[
    'X8 Monitor 0.28.0 | Read-only check','syncData ok 12 ms','msgCount ok 16 ms',
    'syncPeq ok 51 ms','Firmware ID 123','Presets 2 | Unreadable 1','Reconnects 0'
  ].join('\n'));
  assert.deepEqual(r.reads.map(x=>x.kind),['state','counter','state','counter','peq']);
  assert.equal(r.stops.length,1);
  r.tick(1000);r.answer('counter',199);
  assert.equal(r.v().diagnostic.rows.length,3);
  r.verifyReads();r.m.stop();
  assert.equal(r.m.report(),'');
});

test('First failure keeps only a sanitized reason and stops until a new attempt',()=>{
  for(const reason of ['wrong_device','timeout','invalid_data','some IP 10.1.2.3','__proto__']){
    const r=rig();
    r.m.connect(address,false);r.answer('state',reason,false);
    const expected=['wrong_device','timeout','invalid_data'].includes(reason)?reason:'offline';
    assert(r.m.report().includes('syncData '+expected+' 0 ms\nmsgCount skipped\nsyncPeq skipped'));
    // Reject an entire IPv4 literal regardless of network. The version can include "10.".
    assert.doesNotMatch(r.m.report(),/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
    assert(!r.v().state&&!r.v().ip);
    r.idle(35000);r.live();assert.equal(r.m.report(),'');
  }
});

test('A changed device or mismatching bank never yields a successful check',()=>{
  for(const invalid of ['counter','peq','identity']){
    const r=rig();r.live();r.m.runCheck();r.answer('state',state());r.tick();
    r.answer('counter',invalid==='counter'?200:199);r.tick();
    if(invalid==='peq')r.answer('peq',presets(198));
    if(invalid==='identity')r.answer('peq','wrong_device',false);
    assert(!r.v().peq);
    const text=r.m.report();
    if(invalid==='counter')assert(text.includes('msgCount changed')&&text.includes('syncPeq skipped'));
    if(invalid==='peq')assert(text.includes('syncPeq conflict'));
    if(invalid==='identity')assert(!r.v().state&&text.includes('syncPeq wrong_device'));
    r.verifyReads();
  }
});

test('Interrupted check cancels the native job, ignores late data and resumes ordinary status',()=>{
  const r=rig();r.live();r.m.runCheck();r.answer('state',state());r.tick();
  const old=r.current();
  r.hide(true);
  assert.equal(r.stops.length,1);
  assert(r.m.report().includes('msgCount paused'));
  r.idle(60000);r.hide(false);r.reply(old.id,true,22);
  r.answer('state',state());r.tick(1000);r.answer('counter',199);
  assert(!r.v().peq&&!r.reads.some(item=>item.kind==='peq'));
  r.m.connect('',true);r.m.runCheck();
  assert.equal(r.m.report(),'');r.idle(60000);
});

test('Transient EQ failures revalidate the device and retry once when visible',()=>{
  for(const reason of ['offline','timeout']){
    const r=rig();r.live();r.m.eq(true);
    r.answer('peq',reason,false);
    assert(!r.v().live&&!r.v().peq&&r.v().eqError);
    r.idle(1999);r.tick(1);r.answer('state','offline',false);
    r.tick(4000);r.answer('state',state());r.tick();
    r.answer('peq',presets());
    assert(r.v().live&&r.v().peq&&!r.v().eqError);
    assert.equal(r.v().recovered,1);
    r.m.refreshEq();r.answer('peq',reason,false);
    r.tick(2000);r.answer('state',state());r.tick();r.answer('peq',reason,false);
    r.tick(2000);r.answer('state',state());
    for(let i=0;i<8;i++){r.tick(1000);r.answer('counter',199);}
    assert.equal(r.reads.filter(x=>x.kind==='peq').length,4);
    r.m.refreshEq();r.answer('peq',presets());assert(!r.v().eqError);
    r.verifyReads();
  }
});

test('Check accepts optional counters and an empty bank, and stops after a failed read',()=>{
  const r=rig();r.live();r.m.runCheck();
  r.answer('state',state(0,{msgCount:undefined}));r.tick();r.answer('counter',201);
  r.tick();r.answer('peq',{peq:[]});assert(r.m.report().includes('Presets 0'));
  r.m.runCheck();r.answer('state',state());r.tick();r.answer('counter','timeout',false);
  assert(r.m.report().includes('msgCount timeout')&&r.m.report().includes('syncPeq skipped'));
  r.tick(2000);r.answer('state',state());r.tick(1000);r.answer('counter',199);
  assert.equal(r.reads.filter(x=>x.kind==='peq').length,1);
});

const offState=(extra={})=>state(199,{peqEnable:0,...extra});
const offBank=(extra={})=>({...presets(),peqEnable:0,...extra});
function offRig(a={},b={},options={}){
  const r=rig(options);
  r.m.connect(address,false);
  r.answer('state',offState(a));
  r.m.eq(true);
  r.answer('peq',offBank(b));
  return r;
}

test('Enable belongs only to a valid live selection in the foreground EQ view',()=>{
  const reject=r=>{
    assert.equal(r.m.canEnablePeq(),false);
    assert.equal(r.m.enablePeq(),false);
    assert.equal(r.writes.length,0);
  };
  const demo=rig();demo.m.connect('',true);demo.m.eq(true);reject(demo);
  const fresh=rig();reject(fresh);fresh.live();reject(fresh);
  fresh.m.eq(true);fresh.answer('peq',presets());reject(fresh);
  reject(offRig({},{},{control:false}));
  for(const output of [undefined,null,-1,4,'2'])reject(offRig({output}));
  reject(offRig({peqEnable:undefined},{peqEnable:undefined}));
  reject(offRig({peqSelect:undefined},{peqSelect:undefined}));
  reject(offRig({},{peqSelect:1}));
  reject(offRig({},{peq:[]}));
  reject(offRig({},{peq:[{invalid:1,name:'Unreadable'}]}));
  for(const block of [r=>r.m.eq(false),r=>r.hide(true),r=>r.native(false),
      r=>r.m.runCheck(),r=>r.m.refreshEq(),r=>r.m.stop(),r=>r.m.refresh(),
      r=>{r.tick(1000);r.answer('counter','offline',false);},
      r=>{r.tick(1000);r.answer('counter',200);},
      r=>{for(let i=0;i<29;i++){r.tick(1000);r.answer('counter',199);}r.tick(1000);}]){
    const r=offRig();assert(r.m.canEnablePeq());block(r);reject(r);
  }
});

test('One explicit enable supersedes an in-flight poll and publishes only a reconciled pair',()=>{
  const r=offRig();
  r.tick(1000);
  const poll=r.current();
  assert(r.m.enablePeq());
  assert.equal(r.v().peqAction,'sending');
  assert.deepEqual(r.writes,[{host:address,id:poll.id+1,expected:{
    version:123,output:2,peqSelect:0,name:'Flat',msgCount:199
  }}]);
  assert.equal(r.stops.length,1);
  r.reply(poll.id,true,777);
  r.m.runCheck();r.m.refreshEq();r.m.refresh();
  assert(!r.m.enablePeq());
  assert.equal(r.v().diagnostic,null);
  const id=r.writes[0].id;
  r.reply(id,true,true);
  assert.equal(r.v().peqAction,'verifying');
  assert.equal(r.v().state.peqEnable,0);
  assert.equal(r.v().peq.peqEnable,0);
  r.m.runCheck();r.m.refreshEq();
  r.idle(249);r.tick(1);
  r.answer('state',state(200));
  assert.equal(r.v().state.peqEnable,0);
  r.tick();
  assert(!r.m.enablePeq());
  r.answer('peq',presets(200));
  assert.equal(r.v().state.peqEnable,1);
  assert.equal(r.v().peq.peqEnable,1);
  assert.equal(r.v().peqAction,'');
  r.reply(id,false,'changed');
  assert(!r.m.enablePeq());
  assert.equal(r.writes.length,1);
  assert.equal(r.v().diagnostic,null);
  r.tick(1000);r.answer('counter',200);
  r.verifyReads();
});

test('Stale or conflicting verification is re-read, with three pairs maximum and never a repeated write',()=>{
  for(const mode of ['delayed','off','conflict']){
    const r=offRig();
    r.m.enablePeq();r.reply(r.writes[0].id,true,true);
    for(let i=0;i<3;i++){
      r.tick(i===0?250:500);
      const success=mode==='delayed'&&i===2;
      r.answer('state',success||mode==='conflict'?state():offState());
      r.tick();assert(!r.m.enablePeq());
      r.answer('peq',success?presets():offBank());
      if(i<2)assert.equal(r.v().peqAction,'verifying');
      assert.equal(r.v().state.peqEnable,success?1:0);
    }
    assert.equal(r.v().peqAction,mode==='delayed'?'':'unconfirmed');
    if(mode==='conflict')assert.equal(r.v().peq,null);
    else {r.tick(1000);r.answer('counter',199);}
    assert.equal(r.writes.length,1);r.verifyReads();
  }
});

test('Only the X8 name and selector are passed even with missing optional fields and arbitrary preset text',()=>{
  const bankOnly=offRig({msgCount:undefined},{msgCount:1234});
  assert(bankOnly.m.enablePeq());
  assert.equal(bankOnly.writes[0].expected.msgCount,1234);
  const name='A & <B> "PEQ"';
  for(const source of ['state','bank']){
    const absent={peqSelect:undefined,peqEnable:undefined};
    const r=offRig({msgCount:undefined,...(source==='bank'?absent:{})},
      {msgCount:undefined,peq:[{name,filters:[]}],...(source==='state'?absent:{})});
    assert(r.m.enablePeq());
    assert.deepEqual(r.writes[0].expected,{version:123,output:2,peqSelect:0,name});
    r.reply(r.writes[0].id,true,true);
    r.tick(250);r.answer('state',state(200,source==='bank'?absent:{}));
    r.tick();r.answer('peq',{...presets(200),peq:[{name,filters:[]}],...(source==='state'?absent:{})});
    assert.equal(r.v().peq.peqEnable,1);
    assert.equal(r.v().peqAction,'');
  }
});

test('Changed target, ambiguous response, rejected request and wrong identity never prompt a second enable',()=>{
  for(const outcome of ['changed','denied','unsupported','wrong_device','invalid_host','timeout','missing']){
    const r=offRig();
    r.m.enablePeq();
    const id=r.writes[0].id;
    if(outcome==='missing')r.tick(9000);else r.reply(id,false,outcome);
    if(['invalid_host','wrong_device'].includes(outcome)){
      assert(!r.v().connected&&!r.v().state);
      r.idle(30000);
    }else if(['timeout','missing'].includes(outcome)){
      assert.equal(r.v().peqAction,'verifying');
      r.tick(250);r.answer('state',state(202));r.tick();r.answer('peq',presets(202));
      assert.equal(r.v().peqAction,'');
      assert.equal(r.v().peq.peqEnable,1);
    }else{
      assert.equal(r.v().peqAction,outcome==='changed'?'changed':'failed');
      assert(!r.m.canEnablePeq());
      r.tick();r.answer('state',offState());r.tick();r.answer('peq',offBank());
      assert(r.m.canEnablePeq());
    }
    assert.equal(r.writes.length,1);r.verifyReads();
  }
});

test('Readback is tied to output, version, slot and preset name',()=>{
  for(const replacement of [{version:124},{output:0},{peqSelect:1},{name:'Other preset'}]){
    const r=offRig();
    r.m.enablePeq();r.reply(r.writes[0].id,true,true);
    r.tick(250);r.answer('state',state(200,replacement.name?{}:replacement));
    if(replacement.name){
      r.tick();r.answer('peq',{...presets(200),peq:[{...replacement,filters:[]}]});
    }
    assert.equal(r.v().peqAction,'changed');
    assert(!r.v().peq&&!r.m.canEnablePeq());
    assert.equal(r.writes.length,1);
  }
});

test('Paused, stopped or interrupted verifications cannot resume a write or commit late callbacks',()=>{
  for(const stage of ['sending','waiting','state','peq'])for(const interrupt of ['hide','stop','network']){
    const r=offRig();
    r.m.enablePeq();
    if(stage!=='sending')r.reply(r.writes[0].id,true,true);
    if(['state','peq'].includes(stage))r.tick(250);
    if(stage==='peq'){r.answer('state',state(200));r.tick();}
    if(interrupt==='network'){
      if(!['state','peq'].includes(stage))continue;
      r.answer(stage,'timeout',false);
      assert(!r.v().live);
      assert.equal(r.v().peqAction,'unconfirmed');
      r.tick(2000);
    }else{
      const id=stage==='sending'?r.writes[0].id:r.current().id;
      if(interrupt==='hide')r.hide(true);else r.m.stop();
      r.reply(id,true,stage==='state'?state(200):stage==='peq'?presets(200):true);
      r.idle(15000);
      assert(!r.v().peq&&!r.v().live);
      if(interrupt==='hide')r.hide(false);else r.m.connect(address,false);
    }
    r.answer('state',offState());
    if(interrupt!=='stop'){r.tick();r.answer('peq',offBank());}
    assert.equal(r.writes.length,1);
    r.verifyReads();
  }
});
