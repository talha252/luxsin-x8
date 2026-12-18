// Exercise the packaged model in a context without a DOM, storage or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const asset=name=>readFileSync(new URL('../android/assets/'+name,import.meta.url),'utf8');
const window={};
vm.runInNewContext(asset('eq-match.js'),{window});
vm.runInNewContext(asset('live-model.js'),{window});
const {matches,simulate,rate,playable,same,target}=window.X8LiveModel;
const band={type:'PEAKING',fc:500,gain:-2,q:.95};
const factory={name:'Studio',autoPre:1,canDel:0,preamp:-2,
  filters:[{...band,type:'LOW_SHELF'},{type:10}],brand:'Lab',model:'One',form:'A',target:'Warm'};
const active={name:'Voice',autoPre:0,canDel:1,preamp:-1,filters:[band]};
const flat={name:'Flat',autoPre:0,canDel:1,preamp:0,filters:[]};
const copy={...active,name:'Müzik',filters:[{...band,type:4,gain:-3}]};
const flags={msgCount:17,peqEnable:1,peqSelect:1};
const state={...flags,device:'Luxsin-X8',version:31,input:1,output:2,dacGain:0,volume:75,
  audio_enable:1,dsp_enable:1,audioFormat:'PCM 48 kHz · 24 bit'};
const bank={...flags,peq:[factory,active,flat]};
const request=(op,edit={})=>structuredClone({state,bank,op,...edit});
const unpack=value=>JSON.parse(JSON.stringify(value));

test('An editor review binds to the whole selected record, including metadata and every band',()=>{
  assert(same(active,{...active,filters:[{...band,type:4}]}));
  for(const other of [null,{...active,filters:undefined},{...active,canDel:0},
      {...active,brand:'Custom'},{...active,name:'Other'},{...active,autoPre:1},
      {...active,preamp:-1.1},{...active,filters:[{...band,gain:-2.01}]}])
    assert(!same(active,other));
});

test('An intentional flat edit reuses only an exact trim, including in a full bank',()=>{
  const editor=preset=>({editor:true,preset});
  const neutral={...copy,preamp:0,filters:[{...band,gain:0}]};
  assert.equal(target(bank,editor(neutral)).slot,2);
  for(const type of ['LOW_SHELF','HIGH_SHELF',5,6]){
    const shelf={...neutral,filters:[{...band,type,gain:0,q:.7}]};
    assert.equal(target(bank,editor(shelf)).slot,-1);
    const withShelf={...bank,peq:[...bank.peq,shelf]};
    assert.equal(target(withShelf,editor(shelf)).slot,3);
    assert.equal(target(withShelf,editor(neutral)).slot,2);
  }
  const quiet={...flat,preamp:-1};
  const create=target(bank,editor(quiet));
  assert.equal(create.slot,-1);
  assert.equal(create.preset.name,'Flat (2)');
  assert.equal(create.preset.filters[0].gain,0);
  const saved=simulate(request('create',{preset:create.preset}));
  assert.equal(target(saved.bank,editor(quiet)).slot,3);
  const full={...bank,peq:Array.from({length:50},(_,i)=>({...active,name:'P'+i}))};
  full.peq[0]={...quiet,name:'Auto',autoPre:1};
  full.peq[1]=flat;
  full.peq[49]=create.preset;
  assert.equal(target(full,editor(quiet)).slot,49);
  assert.equal(target(full,editor(neutral)).slot,1);
  assert.equal(target(full,editor({...neutral,filters:[{...band,type:1,gain:0}]})).slot,-1);
});

test('Collision suffixes fit the X8 name limit and skip normalized duplicates',()=>{
  const long='a'.repeat(80),prefix='a'.repeat(76);
  const preset={...copy,name:long};
  const source={...bank,peq:[{...active,name:long},{...active,name:prefix+' (２)'},flat]};
  const result=target(source,{editor:true,preset});
  assert.equal(result.preset.name,prefix+' (3)');
  assert.equal(preset.name,long);
  assert(simulate(request('create',{bank:source,preset:result.preset})));
  const astral='a'.repeat(75)+'🎧abc';
  source.peq[0].name=astral;
  assert.equal(target(source,{editor:true,preset:{...copy,name:astral}}).preset.name,'a'.repeat(75)+' (2)');
});

test('Only one supported PCM sample rate is usable',()=>{
  const high={audioFormat:'PCM 384 kHz'};
  assert.equal(window.X8LiveModel.pcmRate(high),384000);
  assert.equal(rate(high),0);
  assert.equal(window.X8LiveModel.pcmRate({audioFormat:'PCM 384 kHz / 96 kHz'}),0);
  for(const [audioFormat,hz] of [['PCM 44,1 kHz',44100],['PCM 176.4kHz 24 bit',176400],
    [' pcm 8000 Hz ',8000],['PCM 192 kHz',192000],['PCM 24 bit · 48000 hz',48000]])
    assert.equal(rate({audioFormat}),hz,audioFormat);
  for(const audioFormat of [null,123,'','PCM','48 kHz','PCM 32 bit','DoP 96 kHz','PCM 384 kHz',
    'PCM DSD64 44.1 kHz','PCM 7.999 kHz','PCM 44100.1 Hz','PCM24 48 kHz',
    'PCM 96 kHz + 48 kHz','PCM 44100Hz 24kHz','PCM 48 kHz'+' '.repeat(128)])
    assert.equal(rate({audioFormat}),0,String(audioFormat));
  assert.equal(rate(null),0);
});

test('Playback needs enabled audio, DSP, PEQ and bands strictly below Nyquist',()=>{
  const low={...state,audioFormat:'PCM 32kHz'};
  assert(playable(low,flat));
  assert(playable(low,factory));
  assert(playable(low,{filters:[{type:'BYPASS',fc:19000},{...band,fc:15999}]}));
  for(const k of ['audio_enable','dsp_enable','peqEnable'])
    for(const value of [true,0,undefined])assert.equal(playable({...low,[k]:value},active),false);
  for(const bad of [null,undefined,{},'bad',{filters:null},{filters:[null]},{filters:[{}]},
    {filters:[{...band,fc:16000}]},{filters:[{...band,fc:'100'}]},{filters:[{...band,type:11}]},
    {filters:[{...band,type:'unknown'}]},{...active,invalid:1}])
    assert.equal(playable(low,bad),false);
  assert.equal(playable(null,active),false);
});

test('A/B never alters the stored bank, including when numeric filter IDs return as labels',()=>{
  for(const e of [request('audition',{preset:factory}),request('restore')]){
    const before=structuredClone(e),result=simulate(e);
    assert.deepEqual(unpack(result.bank),{...bank,msgCount:18});
    assert.deepEqual(unpack(result.state),{...state,msgCount:18});
    assert.deepEqual(e,before);
    result.bank.peq[0].filters[0].type='5';
    result.bank.peq[0].filters[1].type='bypass';
    result.bank.peq[1].filters[0].type=4;
    result.bank.msgCount=0; // monitor reconciles the counter separately
    assert(matches(e,result.bank));
    result.bank.peq[1].filters[0].gain+=.001;
    assert(!matches(e,result.bank));
    assert.deepEqual(e,before);
  }
  const low={...state,audioFormat:'PCM 8 kHz'};
  const high={...copy,filters:[{...band,fc:4000}]};
  assert(!simulate(request('audition',{state:low,preset:high})));
  assert(!simulate(request('audition',{state:low,bank:{...bank,peq:[flat,high]},preset:flat})));
});

test('Create accepts one exact insertion anywhere and keeps every original in order',()=>{
  const e=request('create',{preset:copy});
  for(let i=0;i<=bank.peq.length;i++){
    const rows=structuredClone(bank.peq);
    rows.splice(i,0,copy);
    for(let j=0;j<rows.length;j++){
      const b={...bank,peq:rows,peqSelect:j};
      const before=structuredClone(b);
      assert.equal(matches(e,b),['Voice','Müzik'].includes(rows[j].name));
      assert.deepEqual(b,before);
    }
  }
  const result=simulate(e);
  assert(matches(e,result.bank));
  assert.deepEqual(unpack(result.bank.peq.slice(0,3)),bank.peq);
  assert.equal(result.bank.peqSelect,bank.peqSelect);
  assert.equal(result.bank.peq[3].name,copy.name);
  for(const peq of [[factory,copy,flat],[active,factory,flat,copy],[...bank.peq,copy,copy],
    [...bank.peq,{...copy,preamp:0}],[{...factory,model:'Changed'},active,flat,copy],
    [{...factory,canDel:1},active,flat,copy],[{...factory,filters:[...factory.filters].reverse()},active,flat,copy]])
    assert(!matches(e,{...bank,peq}));
  for(const change of [{peqEnable:0},{peqSelect:-1},{peqSelect:4},{peqSelect:undefined}])
    assert(!matches(e,{...result.bank,...change}));
  const duplicate=simulate(request('create',{preset:{...factory,name:'Studio 2'}}));
  assert.equal(duplicate.bank.peq[3].canDel,1);
  assert.equal(factory.canDel,0);
});

test('Move, rename, select and delete preserve the correct selected record',()=>{
  for(const [op,edit,names,selected] of [
    ['move',{slot:2,to:0},['Flat','Studio','Voice'],2],
    ['move',{slot:1,to:2},['Studio','Flat','Voice'],2],
    ['rename',{slot:1,name:'New'},['Studio','New','Flat'],1],
    ['select',{slot:0},['Studio','Voice','Flat'],0],
    ['delete',{slot:2},['Studio','Voice'],1]
  ]){
    const e=request(op,edit),before=structuredClone(e),r=simulate(e);
    assert.deepEqual(unpack(r.bank.peq).map(p=>p.name),names);
    assert.equal(r.bank.peqSelect,selected);
    assert.equal(r.state.peqSelect,selected);
    assert.deepEqual(e,before);
    assert(matches(e,r.bank));
    assert(!matches(e,{...r.bank,peqSelect:selected===0?1:0}));
    assert(!matches(e,e.bank));
  }
  const earlier=request('delete',{slot:1,bank:{...bank,peqSelect:2},state:{...state,peqSelect:2}});
  assert.equal(simulate(earlier).bank.peqSelect,1);
});

test('Illegal edits, ambiguous names, partial snapshots and selector conflicts fail closed',()=>{
  const old={...state,version:28};
  for(const e of [
    request('replace',{slot:1,preset:copy}),request('delete',{slot:0}),request('delete',{slot:1}),
    request('move',{slot:0,to:1}),request('move',{slot:2,to:2}),request('move',{slot:1,to:3}),
    request('move',{slot:2,to:1,state:old}),request('rename',{slot:2,name:'New',state:old}),
    request('rename',{slot:0,name:'New'}),request('rename',{slot:2,name:'VOICE'}),
    request('select',{slot:1}),request('select',{slot:'0'}),request('select',{slot:-1}),
    request('audition'),request('create'),request('restore',{state:{...state,dsp_enable:0}}),
    request('restore',{bank:{...bank,peq:[active,active]}}),
    request('restore',{bank:{...bank,peq:[factory,{...active,invalid:1}]}}),
    request('restore',{bank:{...bank,peqSelect:0}}),request('restore',{bank:{...bank,peqEnable:0}}),
    request('create',{preset:copy,bank:{...bank,peq:Array.from({length:50},(_,i)=>({...flat,name:'P'+i}))}}),
    ...['VOICE','ﬂat','ＳＴＵＤＩＯ',' Studio ','', ' ', 'Wide\n','X'.repeat(81)]
      .map(name=>request('create',{preset:{...copy,name}}))
  ]){
    assert(!simulate(e),e.op);
    assert(!matches(e,bank),e.op);
  }
  assert(!simulate(null));
  assert(!matches(null,null));
  const stale=request('restore',{state:{...state,msgCount:42}});
  assert(!simulate(stale));
  const wrap=request('restore');
  wrap.bank.msgCount=wrap.state.msgCount=4294967295;
  assert.equal(simulate(wrap).state.msgCount,0);
});

test('The packaged monitor runs A/B and save-as-new on the built-in demo without any bridge',()=>{
  const document={hidden:false,addEventListener(){}};
  const w={X8LiveModel:window.X8LiveModel};
  vm.runInNewContext(asset('monitor.js'),{window:w,document,clearTimeout(){}});
  const m=w.Monitor;
  m.connect('',true);
  m.eq(true);
  const original=unpack(m.view().peq);
  assert(m.liveEq({op:'audition',preset:original.peq[2]}));
  assert(m.view().previewActive);
  assert(!m.liveEq({op:'create',preset:copy}));
  assert(m.liveEq({op:'restore'}));
  assert(!m.view().previewActive);
  assert(m.liveEq({op:'create',preset:copy}));
  assert(!m.liveEq({op:'create',preset:copy}));
  assert.deepEqual(unpack(m.view().demoSafety.bank.peq),original.peq);
  assert.equal(m.view().peq.peq.length,original.peq.length+1);
  assert.equal(m.view().state.msgCount,original.msgCount+3);
});
