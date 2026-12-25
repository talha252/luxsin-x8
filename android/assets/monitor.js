// One native GET at a time. Never infer a device output level, clock lock or mute state.
'use strict';
(function (w) {
  const failures = {
    invalid_host:'Enter a private IPv4 address, e.g. 192.168.1.100.',
    offline:'X8 unreachable. Check Wi-Fi and the IP address.',
    timeout:'X8 took too long to respond.', paused:'Monitoring paused.',
    http:'The X8 did not return a successful response.',
    wrong_device:'This address did not report a Luxsin X8.',
    invalid_data:'The reply did not match the expected X8 format.',
    busy:'A read is still finishing. Try again shortly.',
    denied:'Local network access was denied.', too_large:'The response exceeds the size limit.',
    unsupported:'This read is unavailable.', no_bridge:'Use the Android app to connect to an X8.'
  };
  const sample = {
    state:{device:'Luxsin-X8',version:31,volume:82,input:0,output:2,screenLight:1,
      uac_ver:0, audioFormat:'PCM 96 kHz · 24 bit',msgCount:23,dsp_enable:1,
      audio_enable:1,peqEnable:1,peqSelect:0,pcm:2,dacGain:0,dreMode:0,dacVolumeDirect:0,
      buttonLight:2,knob_breathlight:1,color_enable:1,color_bass_gain:-10,color_mid_gain:5,
      color_treble_gain:0,loudness_enable:0,loudness_bass_gain:20,loudness_treble_gain:10,
      loudness_threshold_gain:-25,crossfeed_enable:0,crossfeed_value:1,width_enable:0,width_value:50,
      language:0,screenOff:1,autoHome:1,sleep:0,vu:0,vu_count:16,vuSensor:0,buttonShort:0,bootSound:6,
      xlr:0,hdmimutepolar:0,hdmiType:0,dacImpedance:0,soundStep:1,balance:0,bt_status:0,
      effect_enable:0,effect_value:1,scene_enable:0,scene_value:0,led_enable:1,led_red:246,led_green:192,led_blue:116},
    peq:{peqEnable:1,peqSelect:0,msgCount:23,peq:[
      {name:'Studio contour',preamp:-3,autoPre:0,canDel:0,filters:[
        {type:'LOW_SHELF',fc:96,gain:2.4,q:.71},{type:'PEAKING',fc:310,gain:-2,q:1},
        {type:'PEAKING',fc:2650,gain:2.6,q:1.2},{type:'HIGH_SHELF',fc:7500,gain:-1,q:.7}]},
      {name:'Overlapping peaks',preamp:-6,autoPre:0,canDel:1,filters:[
        {type:'PEAKING',fc:1000,gain:6,q:1},{type:'PEAKING',fc:1400,gain:4,q:1}]},
      {name:'Flat reference',preamp:0,autoPre:0,canDel:1,filters:[]}]}
  };
  const now=()=>Date.now();
  // The report is built only from fixed labels, outcome codes and bounded
  // integers. Never use raw errors, event history or a snapshot as report text.
  const steps=['state','counter','peq'];
  const labels=['syncData','msgCount','syncPeq'];
  const failureCode=code=>typeof code==='string'&&Object.prototype.hasOwnProperty.call(failures,code)?code:'offline';
  function diagnostic(){
    return {running:true, rows:[], version:null, total:null, unreadable:0, recovered:v.recovered};
  }
  function result(d,kind,code,elapsed){
    d.rows.push({kind,code,ms:Math.max(0,Math.min(99999,Math.round(elapsed)))});
    d.running=code==='ok'&&d.rows.length<steps.length;
  }
  function report(){
    const d=v.diagnostic;
    if(!d||d.running||v.demo)return '';
    const lines=['X8 Monitor 0.28.0 | Read-only check'];
    for(const [i,key] of steps.entries()){
      const row=d.rows.find(r=>r.kind===key);
      lines.push(labels[i]+' '+(row?row.code+' '+row.ms+' ms':'skipped'));
    }
    if(d.version!==null)lines.push('Firmware ID '+d.version);
    if(d.total!==null)lines.push('Presets '+d.total+' | Unreadable '+d.unreadable);
    lines.push('Reconnects '+d.recovered);
    let problem='';
    try{problem=String(w.X8?.lastProblem?.()||'').slice(0,600);}catch(e){}
    if(problem)lines.push('Last app problem '+problem);
    return lines.join('\n');
  }
  let eqTiming;
  function resetData(){
    // The separate lock-screen dial does not load the EQ timing module.
    eqTiming=w.X8EQTiming?.();
    return {connected:false, demo:false, ip:'', live:false, busy:false, state:null,peq:null,
      diagnostic:null,recovered:0,peqAction:'',volumeAction:'',controlAction:'',turning:false,
      liveEqAction:'',previewActive:false,bluetooth:null,bluetoothError:false,utility:null,
      reason:'',misses:0,eqError:'',eqLoading:false,eqAt:0,events:[],checks:0,latency:null,observed:0,checked:0};
  }
  let v=resetData(), timer, serial=0, active=null, nativeActive=true, queued=false;
  let wantState=false, wantEq=false, eqVisible=false, failuresInRow=0, lastEqTry=0, ready=false, graceUsed=false;
  let mismatch=false, lastCounter, retryEq=false, retriedEq=false, lost=false;
  let change=null;
  const visible=()=>nativeActive&&!document.hidden;
  function repaint(what){ if(w.onMonitorChange)w.onMonitorChange(v,what); }
  function log(message){
    v.events.unshift({time:now(),message});
    v.events.length=Math.min(v.events.length,30);
  }
  function cancel(){
    clearBluetooth();
    clearTimeout(timer);
    if(active)clearTimeout(active.deadline);
    if(change?.selection)v.modeResult='unconfirmed';
    if(change){change=null;v.peqAction='unconfirmed';}
    if(active?.kind==='volume')v.volumeAction='unconfirmed';
    if(active?.kind==='control')v.controlAction='unconfirmed';
    if(active?.kind==='utility')v.utility={task:active.tool,ok:false,result:'paused'};
    if(active?.kind==='liveEq'){
      eqTiming?.record(active.timing,'interrupted');
      v.liveEqAction='unconfirmed';
    }
    active=null; queued=false;
    v.busy=false; v.eqLoading=false;
  }
  function cancelNative(){
    if(w.X8 && w.X8.stop)w.X8.stop();
  }
  function invalidateEq(){
    v.peq=null;v.eqAt=0;
  }
  // Status and presets are separate reads. Compare every shared selector even
  // if the firmware omits its counter or reuses it across a profile change.
  function reconcileEq(data,state=v.state,counter=lastCounter){
    const disagrees=(a,b)=>a!==undefined&&b!==undefined&&a!==b;
    if(disagrees(data.msgCount,counter)||disagrees(data.peqEnable,state.peqEnable))return null;
    const peqEnable=data.peqEnable===undefined?state.peqEnable:data.peqEnable;
    if(peqEnable!==undefined&&peqEnable!==0&&peqEnable!==1)return null;
    let peqSelect;
    // An empty bank can carry a placeholder index. It has no selected row.
    if(data.peq.length){
      if(disagrees(data.peqSelect,state.peqSelect))return null;
      peqSelect=data.peqSelect===undefined?state.peqSelect:data.peqSelect;
      if(peqSelect!==undefined&&(!Number.isSafeInteger(peqSelect)||
          peqSelect<0||peqSelect>=data.peq.length))return null;
    }
    return {...data,peqEnable,peqSelect};
  }
  // The target is always the X8 selection, never the local curve or pinned reference.
  function canEnablePeq(){
    const a=v.state,b=v.peq,p=b?.peq[b.peqSelect],time=now();
    return !!(v.connected&&v.live&&!v.demo&&!v.previewActive&&visible()&&eqVisible&&
      typeof w.X8?.enablePeq==='function'&&!change&&!v.diagnostic?.running&&
      (!active||active.kind==='counter')&&!wantState&&!wantEq&&!v.eqError&&
      v.observed&&time>=v.observed&&time-v.observed<30000&&v.eqAt&&time>=v.eqAt&&time-v.eqAt<30000&&
      a?.device==='Luxsin-X8'&&Number.isInteger(a.output)&&a.output>=0&&a.output<=3&&
      b?.peqEnable===0&&p&&!p.invalid&&typeof p.name==='string'&&Array.isArray(p.filters));
  }
  function begin(kind,diagnostic=false){
    const id=++serial;
    active={id,kind,diagnostic,start:now(),deadline:setTimeout(()=>w.x8Reply(id,false,'timeout'),9000)};
    v.busy=true;
    return id;
  }
  const inRange=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function volumeState(a){
    return a?.device==='Luxsin-X8'&&inRange(a.version,0,4294967295)&&
      inRange(a.input,0,5)&&inRange(a.output,0,3)&&inRange(a.volume,0,200)&&
      (a.msgCount===undefined||inRange(a.msgCount,-2147483648,4294967295))&&
      (a.soundStep===undefined||inRange(a.soundStep,0,3))&&
      (a.dacGain===undefined||inRange(a.dacGain,0,3))&&
      (a.dacVolumeDirect===undefined||inRange(a.dacVolumeDirect,0,2));
  }
  // Hold only background bank reads. Status and change-counter checks continue
  // to run so a stopped finger cannot keep stale volume controls alive.
  function volumeGesture(held,owner){
    if(owner!==v||v.demo||!v.connected||v.turning===held)return;
    v.turning=held;
    if(held||change||v.diagnostic?.running||!eqDue())return;
    if(!active)schedule(0);
    else if(active.kind==='counter')queued=true;
  }
  function canStepVolume(direction){
    const a=v.state,time=now();
    return !!((direction===-1||direction===1)&&v.connected&&v.live&&!v.demo&&visible()&&
      typeof w.X8?.stepVolume==='function'&&!change&&!v.diagnostic?.running&&
      (!active||active.kind==='counter'||active.backgroundBank)&&
      !wantState&&!wantEq&&!queued&&
      v.checked&&time>=v.checked&&time-v.checked<4500&&
      v.observed&&time>=v.observed&&time-v.observed<30000&&
      volumeState(a)&&(a.output===2||!a.dacVolumeDirect)&&inRange(a.volume+direction,0,200));
  }
  // Only a fresh gesture may dispatch a step. The poller never queues or retries it.
  // Keep the reported index unchanged until native returns a verified snapshot.
  function stepVolume(direction){
    if(!canStepVolume(direction))return false;
    // A re-grip can interrupt an automatic refresh from the previous turn.
    // Explicit reads, diagnostics and write verification retain priority.
    if(active?.backgroundBank)lastEqTry=0;
    if(active)cancelNative();
    cancel();
    const {version,input,output,volume,msgCount,soundStep,dacGain,dacVolumeDirect}=v.state;
    const id=begin('volume');
    active.turn=v.turning;
    active.expected={version,input,output,volume,direction,msgCount,soundStep,dacGain,dacVolumeDirect};
    v.volumeAction='sending';
    try{w.X8.stepVolume(v.ip,id,JSON.stringify(active.expected));}
    catch(e){w.x8Reply(id,false,'no_bridge');}
    repaint('action');
    return true;
  }
  function finishVolume(job,ok,data,immediate){
    const e=job.expected;
    if((ok&&data?.device!==undefined&&data.device!=='Luxsin-X8')||
       (!ok&&(data==='wrong_device'||data==='invalid_host'))){
      cancel();v=resetData();v.reason=data==='invalid_host'?failures.invalid_host:failures.wrong_device;
      wantState=wantEq=eqVisible=false;repaint('error');return;
    }
    if(ok===true&&volumeState(data)&&data.volume===e.volume+e.direction&&
       data.version===e.version&&data.input===e.input&&data.output===e.output&&
       data.soundStep===e.soundStep&&data.dacGain===e.dacGain&&data.dacVolumeDirect===e.dacVolumeDirect){
      v.volumeAction='';
      const hadBank=!!v.peq;
      installState(data);
      // A changed counter invalidates the preview immediately. A successful
      // turn can replace it once on release, even if the last reply arrives
      // after lift. Preserve the normal backoff for failed bank requests.
      if(job.turn&&hadBank&&!v.peq)lastEqTry=0;
      schedule(immediate||wantState||eqDue()?0:1000);repaint('state');return;
    }
    // An ACK, timeout or ambiguous state can never authorize a second write.
    if(!ok&&data==='timeout')cancelNative();
    v.volumeAction=!ok&&data==='changed'?'changed':'unconfirmed';
    invalidateEq();v.live=false;v.reason='Waiting for X8';
    wantState=true;wantEq=eqVisible;
    schedule(0);repaint('action');
  }
  // Controls have a single owner and a separate review step. No timer can
  // dispatch a setting. Only the new state returned by native may confirm it.
  function canControl(){
    const a=v.state,time=now();
    return !!(v.connected&&v.live&&!v.demo&&visible()&&!v.turning&&!change&&
      !v.diagnostic?.running&&typeof w.X8?.changeControl==='function'&&
      (!active||active.kind==='counter')&&!wantState&&!wantEq&&!queued&&
      v.checked&&time>=v.checked&&time-v.checked<4500&&v.observed&&
      time>=v.observed&&time-v.observed<30000&&volumeState(a)&&
      inRange(a.msgCount,-2147483648,4294967295));
  }
  function changeControl(key,value,before,confirmed=false){
    if(!canControl()||!w.X8Controls.allowed(v.state,key,value)||
       !!w.X8Controls.advanced?.(key)!==confirmed||
       !w.X8Controls.matches(before,v.state))return false;
    if(active)cancelNative();
    cancel();
    const id=begin('control');
    active.expected={key,value,before:v.state};
    if(confirmed)active.expected.confirmed=true;
    v.controlAction='sending';v.undoMode=null;v.modeResult='';
    invalidateEq();
    try{w.X8.changeControl(v.ip,id,JSON.stringify(active.expected));}
    catch(_){w.x8Reply(id,false,'no_bridge');}
    repaint('action');return true;
  }
  function finishControl(job,ok,data,immediate){
    const {before,key,value}=job.expected;
    if(!ok&&data==='sent'&&key==='power'){
      cancel();cancelNative();v=resetData();wantState=wantEq=eqVisible=false;
      v.reason=w.X8Locale.get()==='tr'?'Kapatma komutu gönderildi. X8’i kontrol et.':'Power off sent. Check the X8.';
      repaint('stop');return;
    }
    if((ok&&data?.device!==undefined&&data.device!=='Luxsin-X8')||
       (!ok&&(data==='wrong_device'||data==='invalid_host'))){
      cancel();v=resetData();v.reason=data==='invalid_host'?failures.invalid_host:failures.wrong_device;
      wantState=wantEq=eqVisible=false;repaint('error');return;
    }
    if(ok===true&&volumeState(data)&&inRange(data.msgCount,-2147483648,4294967295)&&
       w.X8Controls.matches({...before,[key]:value},data,key)){
      installState(data);v.controlAction='verified';lastEqTry=0;
      if(eqVisible){v.eqError='';wantEq=true;}
      schedule(immediate||wantState||eqDue()?0:1000);repaint('state');return;
    }
    if(!ok&&data==='timeout')cancelNative();
    v.controlAction=!ok&&data==='sent'?'sent':!ok&&data==='changed'?'changed':'unconfirmed';
    v.live=false;v.reason='Waiting for X8';wantState=true;wantEq=eqVisible;
    schedule(0);repaint('action');
  }
  // Optional device details use the same queue as the dial and settings.
  // Only an explicit tap can initiate them. Drop late replies after closing.
  function clearBluetooth(){
    if(active?.kind==='bluetooth')active.ignore=true;
    v.bluetooth=null;v.bluetoothError=false;
  }
  function clearUtility(){
    if(active?.kind==='utility'){cancelNative();cancel();wantState=true;schedule(0);}
    v.utility=null;
  }
  function availableForDetails(){
    return v.connected&&v.live&&!v.demo&&visible()&&!v.turning&&!change&&!v.diagnostic?.running&&
      (!active||active.kind==='counter')&&!wantState&&v.checked&&now()>=v.checked&&now()-v.checked<4500;
  }
  function loadBluetooth(){
    if(!availableForDetails()||v.state.input!==4||![1,2].includes(v.state.bt_status))return false;
    if(active)cancelNative();
    cancel();
    const id=begin('bluetooth');
    try{w.X8.read(v.ip,'bluetooth',id);}catch(_){w.x8Reply(id,false,'no_bridge');}
    repaint('busy');return true;
  }
  function deviceTool(task,filename='',confirmed=false){
    if(!availableForDetails()||typeof w.X8?.deviceTool!=='function'||
       !['identity','public','increment'].includes(task)||confirmed!==(task==='increment')||
       (task==='increment'&&!Number.isInteger(v.state.msgCount)))return false;
    if(active)cancelNative();
    cancel();
    const id=begin('utility');
    active.tool=task;
    const target={task,version:v.state.version};
    if(task==='public')target.filename=filename;
    if(task==='increment')Object.assign(target,{confirmed:true,counter:v.state.msgCount});
    v.utility={task,waiting:true};
    try{w.X8.deviceTool(v.ip,id,JSON.stringify(target));}catch(_){w.x8Reply(id,false,'no_bridge');}
    repaint('busy');return true;
  }
  function finishDetails(job,ok,data,immediate){
    if(!ok&&data==='timeout')cancelNative();
    if(!ok&&(data==='wrong_device'||data==='invalid_host')){
      cancel();v=resetData();v.reason=failures[data];
      wantState=wantEq=eqVisible=false;repaint('error');return;
    }
    if(job.kind==='bluetooth'&&!job.ignore){
      const a=v.state;
      if(ok&&data?.device==='Luxsin-X8'&&data.version===a.version&&data.input===4&&a.input===4&&
        [1,2].includes(data.bt_status)&&data.bt_status===a.bt_status&&data.msgCount===a.msgCount){
        v.bluetooth={};
        for(const key of ['bt_srcname','bt_title','bt_artist'])
          if(typeof data[key]==='string')v.bluetooth[key]=data[key].slice(0,256);
      }else{v.bluetoothError=true;wantState=true;}
    }
    if(job.kind==='utility'){
      if(!job.ignore)v.utility={task:job.tool,ok:ok===true,result:data};
      if(job.tool==='increment'){invalidateEq();wantState=true;wantEq=eqVisible;v.undoMode=null;}
    }
    schedule(immediate||wantState||eqDue()?0:1000);repaint(job.kind);
  }
  function canLiveEq(){
    if(v.demo)return visible()&&eqVisible&&!!v.peq;
    const s=v.state,b=v.peq,time=now();
    return !!(v.live&&v.connected&&eqVisible&&visible()&&typeof w.X8?.liveEq==='function'&&
      !v.turning&&!change&&!v.diagnostic?.running&&(!active||active.kind==='counter')&&
      !wantState&&!wantEq&&!queued&&!v.eqError&&volumeState(s)&&
      v.checked&&time>=v.checked&&time-v.checked<4500&&v.observed&&time>=v.observed&&
      time-v.observed<30000&&v.eqAt&&time>=v.eqAt&&time-v.eqAt<30000&&
      inRange(s.dacGain,0,3)&&(s.output===2||(s.output===0&&s.dacVolumeDirect===0))&&
      inRange(s.msgCount,-2147483648,4294967295)&&s.msgCount===b?.msgCount&&
      inRange(s.peqEnable,0,1)&&s.peqEnable===b.peqEnable&&s.peqSelect===b.peqSelect&&
      inRange(s.peqSelect,0,b.peq.length-1)&&b.peq.length<=50&&b.peq.every(p=>
        cleanPreset(p)&&inRange(p.canDel,0,1)));
  }
  // The only path from a listening gesture or a reviewed preset edit to the
  // serial transport. No later read, retry, timer or resume can replay it.
  function liveEq(operation,releasedAt){
    if(!canLiveEq()||!operation||!['restore','audition','create','move','select','rename','delete'].includes(operation.op))return false;
    const preview=['restore','audition'].includes(operation.op);
    if(!preview&&v.previewActive)return false;
    const expected={...operation,bank:v.peq,state:v.state};
    if(v.demo){
      const next=w.X8LiveModel.simulate(expected);
      if(!next)return false;
      if(!preview&&operation.op!=='select')v.demoSafety={at:now(),bank:v.peq};
      v.state=next.state;v.peq=next.bank;v.eqAt=now();v.previewActive=operation.op==='audition';
      v.liveEqAction=preview?'sent':'verified';repaint('liveEq');return true;
    }
    if(active)cancelNative();
    cancel();
    const id=begin('liveEq');
    active.expected=expected;
    v.liveEqAction='sending';v.undoMode=null;v.modeResult='';
    if(operation.op==='audition')v.previewActive=true;
    try{
      const payload=JSON.stringify(expected);
      if(preview)active.timing=eqTiming?.start(releasedAt);
      w.X8.liveEq(v.ip,id,payload);
    }
    catch(_){w.x8Reply(id,false,'no_bridge');}
    repaint('action');return true;
  }
  function finishLiveEq(job,ok,data,immediate,metrics){
    const received=job.timing?w.performance.now():undefined;
    const e=job.expected,s=data?.state,b=data?.bank;
    if((ok&&s?.device!==undefined&&s.device!=='Luxsin-X8')||
        (!ok&&(data==='wrong_device'||data==='invalid_host'))){
      cancel();v=resetData();v.reason=data==='invalid_host'?failures.invalid_host:failures.wrong_device;
      wantState=wantEq=eqVisible=false;repaint('error');return;
    }
    if(ok===true&&volumeState(s)&&sameAudio(s,e.state)&&inRange(s.msgCount,-2147483648,4294967295)&&
       Array.isArray(b?.peq)&&b.peq.length<=50&&b.msgCount===s.msgCount&&b.peqSelect===s.peqSelect&&
       b.peqEnable===s.peqEnable&&reconcileEq(b,s,s.msgCount)&&w.X8LiveModel.matches(e,b)){
      installState(s);
      v.peq=b;v.eqError='';v.eqAt=now();mismatch=retriedEq=retryEq=false;
      v.previewActive=e.op==='audition';
      v.liveEqAction=['restore','audition'].includes(e.op)?'sent':'verified';
      eqTiming?.record(job.timing,'sent',metrics,received);
      schedule(immediate||wantState||eqDue()?0:1000);repaint('liveEq');return;
    }
    eqTiming?.record(job.timing,ok===true?'mismatch':data==='timeout'?'timeout':'failed',metrics,received);
    if(!ok&&data==='timeout')cancelNative();
    v.liveEqAction=!ok&&['changed','invalid_data','unsupported','backup'].includes(data)?data:'unconfirmed';
    invalidateEq();v.live=false;v.reason='Waiting for X8';wantState=true;wantEq=eqVisible;
    schedule(0);repaint('liveEq');
  }
  // The explicit PEQ action cannot be reached by the poller or deferred reads.
  function enablePeq(){
    if(!canEnablePeq())return false;
    if(active)cancelNative();
    cancel();
    const {version,output}=v.state,{peqSelect,peq}=v.peq;
    const msgCount=v.state.msgCount??v.peq.msgCount;
    const expected={version,output,peqSelect,name:peq[peqSelect].name,msgCount};
    change={expected,attempts:0,status:null,due:0};
    v.peqAction='sending';
    const id=begin('enable');
    try{w.X8.enablePeq(v.ip,id,JSON.stringify(expected));}
    catch(e){w.x8Reply(id,false,'no_bridge');}
    repaint('action');
    return true;
  }
  // A mode switch has a single absolute slot write. Snapshot both presets.
  // No timer can retry a write. Only state and bank verification may repeat.
  function cleanPreset(p){
    if(!p||p.invalid||typeof p.name!=='string'||!Number.isFinite(p.preamp)||
       !inRange(p.autoPre,0,1)||!Array.isArray(p.filters))return null;
    return {name:p.name,preamp:p.preamp,autoPre:p.autoPre,filters:p.filters};
  }
  const samePreset=(p,snapshot)=>!!snapshot&&JSON.stringify(cleanPreset(p))===JSON.stringify(snapshot);
  const sameAudio=(a,e)=>['version','input','output','volume','peqEnable','dacGain','dacVolumeDirect']
    .every(k=>a[k]===e[k]);
  function canChoose(){
    const a=v.state,b=v.peq,time=now();
    return !!(v.connected&&v.live&&visible()&&!v.demo&&!v.previewActive&&!v.turning&&!change&&eqVisible&&
      typeof w.X8?.selectPeq==='function'&&!v.diagnostic?.running&&
      (!active||active.kind==='counter')&&!wantState&&!wantEq&&!queued&&!v.eqError&&
      v.observed&&time>=v.observed&&time-v.observed<30000&&v.checked&&time>=v.checked&&time-v.checked<4500&&
      v.eqAt&&time>=v.eqAt&&time-v.eqAt<30000&&volumeState(a)&&
      (a.output===2||(a.output===0&&!a.dacVolumeDirect))&&inRange(a.msgCount,-2147483648,4294967295)&&
      inRange(a.peqEnable,0,1)&&inRange(a.peqSelect,0,511)&&b&&
      b.msgCount===a.msgCount&&b.peqEnable===a.peqEnable&&b.peqSelect===a.peqSelect&&
      cleanPreset(b.peq[a.peqSelect]));
  }
  function canUndo(){
    const u=v.undoMode,a=v.state;
    return !!(u&&canChoose()&&sameAudio(a,u)&&a.msgCount===u.msgCount&&a.peqSelect===u.slot&&
      samePreset(v.peq.peq[u.slot],u.preset)&&samePreset(v.peq.peq[u.peqSelect],u.prior));
  }
  function chooseMode(key){
    if(!canChoose())return false;
    const {version,input,output,volume,peqSelect,peqEnable,msgCount,dacGain,dacVolumeDirect}=v.state;
    const rows=v.peq.peq,undo=key==='undo';
    let slot;
    if(undo){
      if(!canUndo())return false;
      slot=v.undoMode.peqSelect;
    }else{
      if(!['speech','stadium','music'].includes(key))return false;
      const d=w.X8Designer,device=output===0?'lyd5':'t5';
      const hits=w.X8ModeSlots(d.parse(d.listening[key][device]).preset,rows);
      if(hits.length!==1)return false;
      slot=hits[0];
    }
    const prior=cleanPreset(rows[peqSelect]),preset=cleanPreset(rows[slot]);
    if(slot===peqSelect||!preset||!prior)return false;
    const expected={version,input,output,volume,peqSelect,peqEnable,msgCount,dacGain,dacVolumeDirect,
      slot,prior,preset};
    const json=JSON.stringify(expected);
    if(json.length>65536)return false;
    if(active)cancelNative();
    cancel();
    change={selection:true,undo,expected:JSON.parse(json),attempts:0,status:null,due:0};
    v.undoMode=null;v.modeResult='pending';v.peqAction='sending';
    const id=begin('select');
    try{w.X8.selectPeq(v.ip,id,json);}catch(_){w.x8Reply(id,false,'no_bridge');}
    repaint('action');
    return true;
  }
  function confirmMode(data){
    const {expected:e,status:a,undo}=change;
    const bank=reconcileEq(data,a,a.msgCount);
    if(!bank||!Number.isInteger(a.msgCount)||data.msgCount!==a.msgCount||
       data.peqEnable!==e.peqEnable||data.peqSelect!==a.peqSelect||a.peqSelect===e.peqSelect){
      if(++change.attempts<3)verifyAfter(350);
      else reloadAfterChange('unconfirmed');
      return;
    }
    if(a.peqSelect!==e.slot||!samePreset(bank.peq[e.slot],e.preset)||
        !samePreset(bank.peq[e.peqSelect],e.prior)){
      reloadAfterChange('changed');return;
    }
    change=null;v.peqAction='';
    installState(a);
    v.peq=bank;v.eqAt=now();v.eqError='';mismatch=retriedEq=false;
    v.modeResult=undo?'restored':'selected';
    v.undoMode=undo?null:{...e,msgCount:a.msgCount};
    schedule(wantState||eqDue()?0:1000);repaint('peq');
  }
  function verifyAfter(delay){
    change.status=null;
    change.due=now()+delay;
    v.peqAction='verifying';
    schedule(delay);repaint('action');
  }
  function reloadAfterChange(result){
    if(change?.selection)v.modeResult=result;
    change=null;v.peqAction=result;
    invalidateEq();
    wantState=true;wantEq=eqVisible;
    schedule(0);repaint('action');
  }
  function verifyBank(data){
    const {expected:e,status:a}=change;
    const bank=reconcileEq(data,a,a.msgCount??data.msgCount);
    const selected=bank?.peq[bank.peqSelect];
    if(bank&&bank.peqSelect!==undefined&&
        (bank.peqSelect!==e.peqSelect||selected?.invalid||selected?.name!==e.name)){
      reloadAfterChange('changed');return;
    }
    const complete=bank&&selected&&bank.peqEnable!==undefined;
    if((!complete||bank.peqEnable!==1)&&++change.attempts<3){
      verifyAfter(500);return;
    }
    if(!complete){
      change=null;v.peqAction='unconfirmed';invalidateEq();
      v.eqError='The preset and status snapshots disagree. Refresh when the X8 is idle.';
      wantEq=false;schedule(1000);repaint('error');return;
    }
    // Publish the pair together. A successful HTTP reply or one isolated
    // state read cannot turn the indicator green while the bank disagrees.
    v.peqAction=bank.peqEnable===1?'':'unconfirmed';
    change=null;
    installState(a);
    v.peq=bank;v.eqAt=now();v.eqError='';mismatch=retriedEq=false;
    schedule(wantState||eqDue()?0:1000);repaint('peq');
  }
  function eqDue(){
    // Explicit requests may retry. After a failed read, don't keep retrying
    // an unsupported endpoint just because the user is viewing that tab.
    return eqVisible&&v.live&&(wantEq||(!v.turning&&!v.eqError&&
      (!v.peq||now()-v.eqAt>=30000)&&now()-lastEqTry>=4000));
  }
  function schedule(delay){
    clearTimeout(timer);
    if(v.connected&&!v.demo&&visible())timer=setTimeout(pump,delay);
  }
  function pump(){
    if(active||!v.connected||v.demo||!visible())return;
    clearTimeout(timer);
    if(change&&change.due>now()){schedule(change.due-now());return;}
    const diagnostic=v.diagnostic?.running;
    const kind=change?(change.status?'peq':'state'):
      diagnostic?steps[v.diagnostic.rows.length]:(wantState||!v.state||now()-v.observed>=30000)?'state':
      eqDue()?'peq':'counter';
    const backgroundBank=kind==='peq'&&!diagnostic&&!change&&!wantEq;
    if(kind==='state')wantState=false;
    if(kind==='peq'){
      if(wantEq)mismatch=false;
      wantEq=false;v.eqLoading=true;lastEqTry=now();
    }
    const id=begin(kind,diagnostic);
    active.backgroundBank=backgroundBank;
    if(diagnostic||kind!=='counter')repaint('busy');
    try {w.X8.read(v.ip,kind,id);} catch(e){w.x8Reply(id,false,'no_bridge');}
  }
  function installState(data,check,elapsed){
    const old=v.state;
    if(old&&(old.input!==data.input||old.bt_status!==data.bt_status||old.msgCount!==data.msgCount||
       old.version!==data.version))clearBluetooth();
    if(!old||old.output!==data.output||typeof w.X8?.previewPending==='function'){
      try{v.previewActive=!!w.X8?.previewPending?.(data.output);}
      catch(_){v.previewActive=true;}
    }
    if(old&&(old.msgCount!==data.msgCount||old.peqSelect!==data.peqSelect||!sameAudio(old,data))){
      v.undoMode=null;
      if(v.modeResult==='selected'||v.modeResult==='restored')v.modeResult='';
    }
    if(lost){v.recovered=Math.min(99999,v.recovered+1);lost=false;}
    if(check){
      check.version=data.version;check.recovered=v.recovered;
      result(check,'state','ok',elapsed);
    }
    if(!v.live)log(old?'Monitoring resumed':'Connected to Luxsin X8');
    if(old){
      const fields=[['input','Input'],['output','Output group'],['volume','Volume index'],
        ['audioFormat','Format'],['screenLight','Brightness'],['dsp_enable','DSP'],
        ['peqEnable','PEQ'],['peqSelect','Preset']];
      let changes=0;
      for(const [key,label] of fields)if(data[key]!==old[key]){
        changes++;log(label+' · '+(old[key]??'—')+' → '+(data[key]??'—'));
      }
      if(!changes&&old.msgCount!==data.msgCount)log('Counter changed · '+(data.msgCount??'unknown'));
    }
    if(v.peq&&old&&(data.msgCount!==old.msgCount||old.peqSelect!==data.peqSelect||
        old.peqEnable!==data.peqEnable||old.output!==data.output||old.version!==data.version)){
      invalidateEq();
    }
    if(data.msgCount!==undefined)lastCounter=data.msgCount;
    v.reason='';v.state=data;v.observed=v.checked=now();v.live=true;failuresInRow=0;v.misses=0;graceUsed=false;
    if(retryEq){wantEq=eqVisible;retriedEq=eqVisible;retryEq=false;}
  }
  function linkFailed(job,data){
    if(data==='timeout')cancelNative();
    cancel();v=resetData();wantState=wantEq=eqVisible=false;
    const code=failureCode(data);
    if(data!=='different'){
      v.reason=failures[code];
      if(job.link==='manual'){
        v.diagnostic=diagnostic();
        result(v.diagnostic,'state',code,now()-job.start);
      }
    }
    repaint('error');
    w.onX8LinkError?.(job.host,job.link,data);
  }
  // Null when a successful reply is usable, otherwise the failure to report.
  function replyProblem(k,data){
    if((k==='state'||k==='peq')&&data&&data.device!==undefined&&data.device!=='Luxsin-X8')return 'wrong_device';
    if(k==='counter')return Number.isSafeInteger(data)&&data>=-2147483648&&data<=4294967295?null:'invalid_data';
    if(k==='state')return data&&data.device==='Luxsin-X8'&&Number.isInteger(data.version)&&
      data.version>=0&&data.version<=4294967295?null:'invalid_data';
    if(k==='peq')return data&&Array.isArray(data.peq)&&data.peq.length<=512?null:'invalid_data';
    return null;
  }
  function readFailed(k,data,check,elapsed){
    // Phone Wi-Fi drops single replies, especially with power saving or
    // Wi-Fi+. Repeat one fast read quietly before reporting a loss. Writes
    // are never repeated and the freshness windows still gate every change.
    if((k==='counter'||k==='state')&&v.live&&!graceUsed&&!change&&!check&&v.peqAction!=='verifying'&&
        ['timeout','offline','http'].includes(data)&&elapsed<4000){
      graceUsed=true;wantState=true;schedule(400);return;
    }
    clearBluetooth();
    if(change){
      if(change.selection)v.modeResult='unconfirmed';
      change=null;v.peqAction='unconfirmed';wantState=true;
      if(k==='state')wantEq=eqVisible;
    }
    data=failureCode(data);
    const msg=failures[data];
    if(check)result(check,k,data,elapsed);
    if(!v.state||data==='wrong_device'||data==='invalid_host'){
      // An identity failure invalidates the entire session, including
      // previous dashboard values and any queued reads for this address.
      const evidence=check||diagnostic();
      if(!check)result(evidence,k,data,elapsed);
      cancel();v=resetData();v.reason=msg;v.diagnostic=evidence;wantState=wantEq=eqVisible=false;
      repaint('error');return;
    }
    invalidateEq();
    const network=k==='peq'&&(data==='offline'||data==='timeout');
    if(k==='peq'){
      v.eqError=msg;log('Preset read failed. '+msg);
      retryEq=network&&!retriedEq;
    }
    if(k!=='peq'||network){
      if(k!=='peq'&&(v.live||v.reason!==msg))log(msg);
      lost=true;v.live=false;v.reason=msg;wantState=true;
      failuresInRow++;v.misses=failuresInRow;
    }
    repaint('error');
    schedule(k==='peq'&&!network?1000:Math.min(15000,1000*Math.pow(2,Math.min(failuresInRow,4))));
  }
  // A pending PEQ change needs a matching state first, then a matching bank.
  function continueChange(k,data){
    if(k!=='state'){
      if(change.selection)confirmMode(data);
      else verifyBank(data);
      return;
    }
    const e=change.expected;
    const moved=change.selection?
      !sameAudio(data,e)||![e.slot,e.peqSelect].includes(data.peqSelect):
      data.version!==e.version||data.output!==e.output||
        (data.peqSelect!==undefined&&data.peqSelect!==e.peqSelect);
    if(moved){reloadAfterChange('changed');return;}
    change.status=data;schedule(0);
  }
  // False when the preset list and the status disagree.
  function installBank(data,check,elapsed){
    const bank=reconcileEq(data);
    if(check){
      result(check,'peq',bank?'ok':'conflict',elapsed);
      if(bank){
        check.total=bank.peq.length;
        check.unreadable=bank.peq.filter(p=>p?.invalid).length;
      }
    }
    v.eqError='';
    if(!bank){
      invalidateEq();wantState=true;
      // Reconcile once. Further mismatches require a manual reload.
      if(mismatch||check)v.eqError='The preset and status snapshots disagree. Refresh when the X8 is idle.';
      mismatch=true;
    }else{
      v.peq=bank;v.eqAt=now();mismatch=retriedEq=false;
      if(bank.peqEnable===1&&v.peqAction!=='changed')v.peqAction='';
    }
    return !!bank;
  }
  w.x8Reply=function(id,ok,data,metrics){
    if(!active||id!==active.id||!v.connected||v.demo||!visible())return;
    const job=active,k=job.kind;
    active=null; clearTimeout(job.deadline); v.busy=false; v.eqLoading=false;
    let immediate=queued;queued=false;
    if(job.link&&ok!==true){linkFailed(job,data);return;}
    if(k==='volume'){finishVolume(job,ok,data,immediate);return;}
    if(k==='control'){finishControl(job,ok,data,immediate);return;}
    if(k==='bluetooth'||k==='utility'){finishDetails(job,ok,data,immediate);return;}
    if(k==='liveEq'){finishLiveEq(job,ok,data,immediate,metrics);return;}
    const problem=ok?replyProblem(k,data):null;
    if(problem){ok=false;data=problem;}
    const elapsed=Math.max(0,now()-job.start);
    const check=job.diagnostic?v.diagnostic:null;
    if(k==='enable'||k==='select'){
      // The device might have handled a request whose acknowledgment was lost.
      if(!ok&&(data==='wrong_device'||data==='invalid_host')){
        cancel();v=resetData();v.reason=failures[data];wantState=wantEq=eqVisible=false;
        repaint('error');return;
      }
      if((ok&&data===true)||(!ok&&(data==='timeout'||data==='offline')))verifyAfter(250);
      else reloadAfterChange(data==='changed'?'changed':'failed');
      return;
    }
    if(!ok){readFailed(k,data,check,elapsed);return;}
    v.checks++;v.latency=elapsed;
    if(change){continueChange(k,data);return;}
    if(k==='counter'){
      v.checked=now();
      if(check)result(check,k,v.state.msgCount!==undefined&&v.state.msgCount!==data?'changed':'ok',elapsed);
      if(data!==lastCounter){
        clearBluetooth();
        lastCounter=data;
        invalidateEq();wantState=!check?.running;immediate=true;
      }
    }else if(k==='state'){
      installState(data,check,elapsed);
      if(eqDue())immediate=true;
    }else if(!installBank(data,check,elapsed))immediate=true;
    repaint(k);schedule(immediate||check?.running?0:1000);
  };
  function runCheck(){
    if(!v.connected||v.demo||!visible()||v.diagnostic?.running||!v.state||change||
        active?.kind==='volume'||active?.kind==='control'||active?.kind==='liveEq')return;
    // A foreground check owns the same serialized queue. Discard a late
    // completion from an interrupted poll via its per-request ID.
    if(active)cancelNative();
    cancel();
    v.diagnostic=diagnostic();
    mismatch=wantEq=retryEq=retriedEq=false;
    pump();
  }
  function connect(ip,demo,mode='manual'){
    cancel();v=resetData();v.ip=ip;v.demo=!!demo;failuresInRow=0;graceUsed=false;eqVisible=wantEq=false;lastEqTry=0;
    lost=retryEq=retriedEq=mismatch=false;lastCounter=undefined;
    if(demo){
      cancelNative();
      v.connected=true;v.state={...sample.state};v.peq=JSON.parse(JSON.stringify(sample.peq));v.observed=v.eqAt=now();
      log('Demo fixture loaded. Network disabled.');repaint('start');return;
    }
    if(!w.X8){v.reason=failures.no_bridge;repaint('error');return;}
    if(typeof w.X8.connectAddress==='function'){
      if(!visible())return;
      v.connected=true;wantState=wantEq=false;
      const id=begin('state');
      active.link=mode;active.host=ip;
      repaint('busy');
      try{w.X8.connectAddress(ip,id,mode);}
      catch(_){w.x8Reply(id,false,'no_bridge');}
      return;
    }
    // The isolated lock dial uses its own opaque, already approved route.
    if(!w.X8.saveAddress(ip)){v.reason=failures.invalid_host;repaint('error');return;}
    v.connected=true;wantState=true;pump();
  }
  function resume(){
    const next=visible();
    if(next===ready)return;
    ready=next;
    if(!v.connected||v.demo)return;
    if(!next){
      if(active?.link){
        cancel();cancelNative();v=resetData();wantState=wantEq=eqVisible=false;repaint('pause');return;
      }
      v.turning=false;
      const d=v.diagnostic;
      if(d?.running)result(d,steps[d.rows.length],'paused',active?now()-active.start:0);
      v.undoMode=null;
      if(v.modeResult==='selected'||v.modeResult==='restored')v.modeResult='';
      cancel();cancelNative();v.live=false;v.reason=failures.paused;invalidateEq();repaint('pause');
    }else{
      wantState=true;wantEq=eqVisible;pump();
    }
  }
  ready=visible();
  w.x8Lifecycle=on=>{nativeActive=on;resume();};
  // Native reports a local network again. Read now instead of waiting out the
  // back-off. Only a lost read session qualifies; no write is replayed.
  w.x8NetworkBack=()=>{
    if(!v.connected||v.demo||v.live||active||change||!visible())return;
    failuresInRow=0;wantState=true;schedule(0);
  };
  document.addEventListener('visibilitychange',resume);
  w.Monitor={
    volumeGesture,
    demoStep(direction){
      if(!v.demo||!v.state||!visible()||(direction!==1&&direction!==-1))return;
      const volume=v.state.volume+direction;
      if(!inRange(volume,0,200))return;
      v.state={...v.state,volume};repaint('demoVolume');
    },
    canChoose,canUndo,chooseMode,canControl,changeControl,canLiveEq,liveEq,
    eqTiming:()=>v.connected&&!v.demo?eqTiming?.summary():null,
    loadBluetooth,clearBluetooth,deviceTool,clearUtility,availableForDetails,
    view:()=>v,connect,runCheck,report,canEnablePeq,enablePeq,canStepVolume,stepVolume,
    stop(){cancel();cancelNative();v=resetData();wantEq=eqVisible=false;repaint('stop');},
    refresh(){wantState=true;wantEq=eqVisible;retriedEq=false;if(active)queued=true;else pump();},
    eq(show){eqVisible=show;wantEq=show;if(show&&!v.demo&&v.live){retriedEq=false;if(active)queued=true;else pump();}},
    refreshEq(){
      if(!change)v.peqAction='';
      wantEq=true;retriedEq=false;if(active)queued=true;else pump();
    }
  };
})(window);
