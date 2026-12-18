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
    state:{device:'Luxsin-X8',version:0,volume:82,input:0,output:2,screenLight:1,
      uac_ver:0, audioFormat:'PCM 96 kHz · 24 bit',msgCount:23,dsp_enable:1,
      audio_enable:1,peqEnable:1,peqSelect:0,pcm:2,dacGain:0,dreMode:0,dacVolumeDirect:0},
    peq:{peqEnable:1,peqSelect:0,msgCount:23,peq:[
      {name:'Studio contour',preamp:-3,autoPre:0,filters:[
        {type:'LOW_SHELF',fc:96,gain:2.4,q:.71},{type:'PEAKING',fc:310,gain:-2,q:1},
        {type:'PEAKING',fc:2650,gain:2.6,q:1.2},{type:'HIGH_SHELF',fc:7500,gain:-1,q:.7}]},
      {name:'Overlapping peaks',preamp:-6,autoPre:0,filters:[
        {type:'PEAKING',fc:1000,gain:6,q:1},{type:'PEAKING',fc:1400,gain:4,q:1}]},
      {name:'Flat reference',preamp:0,autoPre:0,filters:[]}]}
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
    const lines=['X8 Monitor 0.11.0 | Read-only check'];
    for(const [i,key] of steps.entries()){
      const row=d.rows.find(r=>r.kind===key);
      lines.push(labels[i]+' '+(row?row.code+' '+row.ms+' ms':'skipped'));
    }
    if(d.version!==null)lines.push('Firmware ID '+d.version);
    if(d.total!==null)lines.push('Presets '+d.total+' | Unreadable '+d.unreadable);
    lines.push('Reconnects '+d.recovered);
    return lines.join('\n');
  }
  function resetData(){
    return {connected:false, demo:false, ip:'', live:false, busy:false, state:null,peq:null,
      diagnostic:null,recovered:0,
      reason:'',eqError:'',eqLoading:false,eqAt:0,events:[],checks:0,latency:null,observed:0,checked:0};
  }
  let v=resetData(), timer, serial=0, active=null, nativeActive=true, queued=false;
  let wantState=false, wantEq=false, eqVisible=false, failuresInRow=0, lastEqTry=0, ready=false;
  let mismatch=false, lastCounter, retryEq=false, retriedEq=false, lost=false;
  const visible=()=>nativeActive&&!document.hidden;
  function repaint(what){ if(w.onMonitorChange)w.onMonitorChange(v,what); }
  function log(message){
    v.events.unshift({time:now(),message});
    v.events.length=Math.min(v.events.length,30);
  }
  function cancel(){
    clearTimeout(timer);
    if(active)clearTimeout(active.deadline);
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
  function reconcileEq(data){
    const disagrees=(a,b)=>a!==undefined&&b!==undefined&&a!==b;
    const state=v.state;
    if(disagrees(data.msgCount,lastCounter)||disagrees(data.peqEnable,state.peqEnable))return null;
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
  function eqDue(){
    // Explicit requests may retry. After a failed read, don't keep retrying
    // an unsupported endpoint just because the user is viewing that tab.
    return eqVisible&&v.live&&(wantEq||(!v.eqError&&
      (!v.peq||now()-v.eqAt>=30000)&&now()-lastEqTry>=4000));
  }
  function schedule(delay){
    clearTimeout(timer);
    if(v.connected&&!v.demo&&visible())timer=setTimeout(pump,delay);
  }
  function pump(){
    if(active||!v.connected||v.demo||!visible())return;
    clearTimeout(timer);
    const diagnostic=v.diagnostic?.running;
    const kind=diagnostic?steps[v.diagnostic.rows.length]:(wantState||!v.state||now()-v.observed>=30000)?'state':
      eqDue()?'peq':'counter';
    const id=++serial;
    if(kind==='state')wantState=false;
    if(kind==='peq'){
      if(wantEq)mismatch=false;
      wantEq=false;v.eqLoading=true;lastEqTry=now();
    }
    active={id,kind,diagnostic,start:now(),deadline:setTimeout(()=>w.x8Reply(id,false,'timeout'),9000)};
    v.busy=true;
    if(diagnostic||kind!=='counter')repaint('busy');
    try {w.X8.read(v.ip,kind,id);} catch(e){w.x8Reply(id,false,'no_bridge');}
  }
  w.x8Reply=function(id,ok,data){
    if(!active||id!==active.id||!v.connected||v.demo||!visible())return;
    const job=active,k=job.kind;
    active=null; clearTimeout(job.deadline); v.busy=false; v.eqLoading=false;
    let immediate=queued;queued=false;
    if(ok&&(k==='state'||k==='peq')&&data&&data.device!==undefined&&data.device!=='Luxsin-X8'){
      ok=false;data='wrong_device';
    }
    if(ok&&((k==='counter'&&(!Number.isSafeInteger(data)||data< -2147483648||data>4294967295))||
      (k==='state'&&(!data||data.device!=='Luxsin-X8'||!Number.isInteger(data.version)||data.version<0||data.version>4294967295))||
      (k==='peq'&&(!data||!Array.isArray(data.peq)||data.peq.length>512)))) {ok=false;data='invalid_data';}
    const elapsed=Math.max(0,now()-job.start);
    const check=job.diagnostic?v.diagnostic:null;
    if(!ok){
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
        failuresInRow++;
      }
      repaint('error');
      schedule(k==='peq'&&!network?1000:Math.min(15000,1000*Math.pow(2,Math.min(failuresInRow,4))));return;
    }
    v.checks++;v.latency=elapsed;
    if(k==='counter'){
      v.checked=now();
      if(check)result(check,k,v.state.msgCount!==undefined&&v.state.msgCount!==data?'changed':'ok',elapsed);
      if(data!==lastCounter){
        lastCounter=data;
        invalidateEq();wantState=!check?.running;immediate=true;
      }
    }else if(k==='state'){
      const old=v.state;
      if(lost){v.recovered=Math.min(99999,v.recovered+1);lost=false;}
      if(check){
        check.version=data.version;check.recovered=v.recovered;
        result(check,k,'ok',elapsed);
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
      v.reason='';v.state=data;v.observed=v.checked=now();v.live=true;failuresInRow=0;
      if(retryEq){wantEq=eqVisible;retriedEq=eqVisible;retryEq=false;}
      if(eqDue())immediate=true;
    }else{
      const bank=reconcileEq(data);
      if(check){
        result(check,k,bank?'ok':'conflict',elapsed);
        if(bank){
          check.total=bank.peq.length;
          check.unreadable=bank.peq.filter(p=>p?.invalid).length;
        }
      }
      v.eqError='';
      if(!bank){
        invalidateEq();wantState=true;immediate=true;
        // Reconcile once. Further mismatches require a manual reload.
        if(mismatch||check)v.eqError='The preset and status snapshots disagree. Refresh when the X8 is idle.';
        mismatch=true;
      }else{
        v.peq=bank;v.eqAt=now();mismatch=retriedEq=false;
      }
    }
    repaint(k);schedule(immediate||check?.running?0:1000);
  };
  function runCheck(){
    if(!v.connected||v.demo||!visible()||v.diagnostic?.running||!v.state)return;
    // A foreground check owns the same serialized queue. Discard a late
    // completion from an interrupted poll via its per-request ID.
    if(active)cancelNative();
    cancel();
    v.diagnostic=diagnostic();
    mismatch=wantEq=retryEq=retriedEq=false;
    pump();
  }
  function connect(ip,demo){
    cancel();v=resetData();v.ip=ip;v.demo=!!demo;failuresInRow=0;eqVisible=wantEq=false;lastEqTry=0;
    lost=retryEq=retriedEq=mismatch=false;lastCounter=undefined;
    if(demo){
      cancelNative();
      v.connected=true;v.state=sample.state;v.peq=sample.peq;v.observed=v.eqAt=now();
      log('Demo fixture loaded. Network disabled.');repaint('start');return;
    }
    if(!w.X8){v.reason=failures.no_bridge;repaint('error');return;}
    if(!w.X8.saveAddress(ip)){v.reason=failures.invalid_host;repaint('error');return;}
    v.connected=true;wantState=true;pump();
  }
  function resume(){
    const next=visible();
    if(next===ready)return;
    ready=next;
    if(!v.connected||v.demo)return;
    if(!next){
      const d=v.diagnostic;
      if(d?.running)result(d,steps[d.rows.length],'paused',active?now()-active.start:0);
      cancel();cancelNative();v.live=false;v.reason=failures.paused;invalidateEq();repaint('pause');
    }else{
      wantState=true;wantEq=eqVisible;pump();
    }
  }
  ready=visible();
  w.x8Lifecycle=on=>{nativeActive=on;resume();};
  document.addEventListener('visibilitychange',resume);
  w.Monitor={
    view:()=>v,connect,runCheck,report,
    stop(){cancel();cancelNative();v=resetData();wantEq=eqVisible=false;repaint('stop');},
    refresh(){wantState=true;wantEq=eqVisible;retriedEq=false;if(active)queued=true;else pump();},
    eq(show){eqVisible=show;wantEq=show;if(show&&!v.demo&&v.live){retriedEq=false;if(active)queued=true;else pump();}},
    refreshEq(){wantEq=true;retriedEq=false;if(active)queued=true;else pump();}
  };
})(window);
