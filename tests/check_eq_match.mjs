import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context={window:{}};
for(const file of ['profiles','eq','designer','eq-match','live-model']){
  vm.runInNewContext(readFileSync(new URL('../android/assets/'+file+'.js',import.meta.url),'utf8'),context);
}
const {X8Designer:D,X8Match:match}=context.window;
const now=50000;
const music=D.parse(D.listening.music.lyd5);
function view(draft=music){
  const p=structuredClone(draft.preset);
  p.name='User-chosen slot name';
  p.autoPre=0;
  return {live:true,demo:false,connected:true,observed:now-300,checked:now-200,eqAt:now-100,
    state:{device:'Luxsin-X8',version:31,output:draft.device==='lyd5'?0:2,
      dsp_enable:1,audio_enable:1,audioFormat:'PCM 96 kHz · 24 bit',peqSelect:1,peqEnable:1,msgCount:199},
    peq:{peqSelect:1,peqEnable:1,msgCount:199,peq:[{name:'Flat',preamp:0,filters:[]},p]}};
}
function check(status,patch){
  const v=view();
  patch(v,v.state,v.peq,v.peq.peq[1]);
  assert.equal(match(music,v,now).status,status);
}

test('Flat editor readback keeps PEQ and preamp checks without matching a blank recipe',()=>{
  const draft={...music,editor:true,preset:{...music.preset,preamp:-2,filters:[]}};
  const v=view(draft);
  assert.equal(match(draft,v,now).status,'match');
  assert.equal(match({...draft,editor:false},v,now).status,'unknown');
  v.peq.peq[1].filters=[{type:4,gain:0,fc:500,q:1},{type:10}];
  assert.equal(match(draft,v,now).status,'match');
  for(const type of [5,6,'LOW_SHELF','HIGH_SHELF']){
    v.peq.peq[1].filters[0].type=type;
    assert.equal(match(draft,v,now).status,'filters');
  }
  v.peq.peq[1].filters[0].type=4;
  v.state.peqEnable=v.peq.peqEnable=0;
  assert.equal(match(draft,v,now).status,'off');
  v.peq.peq[1].preamp=0;
  assert.equal(match(draft,v,now).status,'preamp');
  v.peq.peq[1].filters[0].type='HIGH_PASS';
  assert.equal(match(draft,v,now).status,'filters');
});

test('A matching slot can still have a neutral band outside the current PCM range',()=>{
  const draft={...music,editor:true,preset:{...music.preset,preamp:-2,filters:[]}};
  const v=view(draft);
  v.state.audioFormat='PCM 32 kHz';
  const row=v.peq.peq[1];
  row.filters=[{type:4,gain:0,fc:16000,q:1}];
  assert.equal(match(draft,v,now).status,'unknown');
  row.filters[0].fc=15999;
  assert.equal(match(draft,v,now).status,'match');
  row.filters=[{type:'BYPASS',fc:18000}];
  assert.equal(match(draft,v,now).status,'match');
  const standalone={window:{}};
  vm.runInNewContext(readFileSync(new URL('../android/assets/eq-match.js',import.meta.url),'utf8'),standalone);
  assert.equal(standalone.window.X8Match(draft,v,now).status,'unknown');
});

test('Six actual recipes, three strengths, both outputs and 10-slot Batch Edit text',()=>{
  for(const recipe of Object.values(D.listening))for(const text of Object.values(recipe)){
    const d=D.parse(text);
    for(const strength of [1,2,3]){
      const draft=D.create(d.device,d.intents,strength);
      const v=view(draft),p=v.peq.peq[1];
      p.filters=draft.batch.split('\n').slice(1).map((line,i)=>{
        const [,fc,gain,q]=line.match(/ON PEAK Fc ([\d.]+) Hz Gain (-?[\d.]+) dB Q ([\d.]+)$/);
        return {type:[4,'4','PEAKING'][i%3],fc:+fc,gain:+gain,q:+q};
      }).reverse();
      assert.equal(p.filters.length,10);
      const original=structuredClone(v);
      const r=match(draft,v,now);
      assert.equal(r.status,'match');
      assert.equal(r.slot,1);
      assert.deepEqual(v,original);
      v.state.output=d.device==='lyd5'?2:0;
      assert.equal(match(draft,v,now).status,'route');
    }
  }
});

test('Reject stale state, simulated connections and incompatible output',()=>{
  for(const patch of [{live:false},{demo:true},{connected:false},{observed:0},{checked:0},
    {observed:now-30000},{checked:now-4500},{observed:now+1},{checked:now+1}]){
    check('offline',v=>Object.assign(v,patch));
  }
  check('offline',(_,a)=>a.device='Other');
  check('offline',v=>delete v.state);
  check('unknown',(_,a)=>delete a.output);
  for(const output of [1,2,3])check('route',(_,a)=>a.output=output);
  assert.equal(match(null,view(),now).status,'unknown');
  assert.equal(match(music,null,now).status,'offline');
});

test('Require a coherent, current selected slot. Never search by preset name',()=>{
  for(const patch of [{eqAt:now-30000},{eqAt:now+1},{eqAt:0},{eqLoading:true},
    {eqError:'network'},{peqAction:'sending'},{peqAction:'verifying'},{volumeAction:'sending'},{peq:null}]){
    check('unread',v=>Object.assign(v,patch));
  }
  for(const key of ['peqEnable','peqSelect','msgCount']){
    check('unread',(_,a)=>a[key]++);
    check('match',(_,a)=>delete a[key]);
    check('match',(_,a,b)=>delete b[key]);
  }
  for(const i of [undefined,-1,2,0.4,'1',null])check('unread',(_,a,b)=>a.peqSelect=b.peqSelect=i);
  check('unread',(_,a,b,p)=>p.invalid=1);
  check('unread',(_,a,b)=>b.peq=[]);
  check('filters',(_,a,b)=>{a.peqSelect=b.peqSelect=0;b.peq[0].name=music.preset.name;});
});

test('Every active peak and repeated band must agree. Ignore only known neutral padding',()=>{
  const alter=(status,fn)=>check(status,(_,a,b,p)=>fn(p.filters,p));
  for(const t of [10,'10','BYPASS'])alter('match',fs=>fs.push({type:t}));
  for(const field of ['fc','gain','q']){
    alter('filters',fs=>fs[0][field]+=.001);
    for(const bad of [NaN,Infinity,undefined,null,''])alter('unknown',fs=>fs[0][field]=bad);
  }
  alter('filters',fs=>fs.push({...fs[0]}));
  alter('filters',fs=>fs.pop());
  alter('filters',fs=>fs.push({type:1,fc:80,q:1,gain:0}));
  alter('unknown',fs=>fs.push({type:'MYSTERY',fc:80,q:1,gain:0}));
  alter('unknown',fs=>fs.push({type:10,gain:NaN}));
  alter('unknown',fs=>fs.push({type:4,fc:80,gain:0}));
  alter('unknown',(fs,p)=>delete p.filters);
  alter('unknown',(fs,p)=>p.filters=new Array(129).fill(fs[0]));
});

test('Separate preamp, PEQ, DSP and signal checks from the filter match',()=>{
  check('auto',(_,a,b,p)=>p.autoPre=1);
  check('preamp',(_,a,b,p)=>p.preamp=-4);
  check('unknown',(_,a,b,p)=>delete p.autoPre);
  check('unknown',(_,a,b,p)=>p.preamp=NaN);
  check('off',(_,a,b)=>a.peqEnable=b.peqEnable=0);
  check('unknown',(_,a,b)=>a.peqEnable=b.peqEnable=undefined);
  for(const field of ['dsp_enable','audio_enable']){
    check('bypass',(_,a)=>a[field]=0);
    check('unknown',(_,a)=>delete a[field]);
  }
  for(const fmt of ['PCM 44,1kHz','PCM 48000 Hz','PCM 192 kHz'])check('match',(_,a)=>a.audioFormat=fmt);
  for(const fmt of ['DSD128','Native DSD 64','PCM 352.8 kHz','PCM 384000 Hz'])check('bypass',(_,a)=>a.audioFormat=fmt);
  for(const fmt of ['','48 kHz','PCM','PCM unknown',undefined,'AAC 48kHz',
    'PCM 44.1 kHz / 96 kHz','PCM 96 kHz → 384 kHz','PCM 44.1 kHz'+' '.repeat(128)])
    check('unknown',(_,a)=>a.audioFormat=fmt);
});

test('Real Monitor lifecycle invalidates a previous success on pause and changed output',()=>{
  const reads=[];
  const window={X8:{
    saveAddress:()=>true,stop(){},read:(host,kind,id)=>reads.push({kind,id}),
    stepVolume:()=>assert.fail('Volume write'),enablePeq:()=>assert.fail('PEQ write')
  }};
  vm.runInNewContext(readFileSync(new URL('../android/assets/monitor.js',import.meta.url),'utf8'),{
    window,document:{hidden:false,addEventListener(){}},Date:{now:()=>now},
    setTimeout(){},clearTimeout(){}
  });
  const monitor=window.Monitor;
  const reply=(kind,data)=>{
    const job=reads.shift();
    assert.equal(job.kind,kind);
    window.x8Reply(job.id,true,data);
  };
  const status=()=>match(music,monitor.view(),now).status;
  const v=view();
  monitor.connect('10.0.0.7',false);
  reply('state',v.state);
  assert.equal(status(),'unread');
  monitor.eq(true);
  reply('peq',v.peq);
  assert.equal(status(),'match');
  window.x8Lifecycle(false);
  assert.equal(status(),'offline');
  window.x8Lifecycle(true);
  reply('state',{...v.state,output:2});
  assert.equal(status(),'route');
  assert.equal(reads.length,0);
});
