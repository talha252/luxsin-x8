// Read-only check of the selected X8 slot against the exact Designer draft.
// A match describes reported settings only. It cannot confirm acoustic output.
(function(host){
  'use strict';
  const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  const db=n=>Number.isFinite(n)&&Math.abs(n)<=120;
  const types=['LOW_PASS','HIGH_PASS','BAND_PASS','NOTCH','PEAKING','LOW_SHELF',
    'HIGH_SHELF','ALL_PASS','LPF_1ST','HPF_1ST','BYPASS'];

  // X8Protocol supplies numbers and an array, even for encoded filter lists.
  // Preserve duplicate peaks. Only bypassed slots and valid zero-gain peaks
  // are neutral here. A 0 dB high-pass, for example, still changes the signal.
  function peaks(filters){
    if(!Array.isArray(filters)||filters.length>128)return null;
    const result=[];
    for(const f of filters){
      if(!f||typeof f!=='object')return null;
      const raw=typeof f.type==='string'?f.type.trim().toUpperCase():f.type;
      const type=typeof raw==='string'?(/^(?:[0-9]|10)$/.test(raw)?Number(raw):types.indexOf(raw)):raw;
      if(!integer(type,0,10))return null;
      if(type===10){
        if([f.fc,f.gain,f.q].some(x=>x!==undefined&&!Number.isFinite(x)))return null;
        continue;
      }
      if(!Number.isFinite(f.fc)||f.fc<=0||!Number.isFinite(f.q)||f.q<=0||!db(f.gain))return null;
      if(type===4&&f.gain===0)continue;
      result.push([type,f.fc,f.gain,f.q].join('/'));
    }
    return result.sort();
  }

  // Compare actual active bands, preserving duplicates. A name or remembered
  // slot alone cannot identify a listening mode after a bank edit.
  host.X8ModeSlots=function(wanted,bank,allowFlat=false){
    const target=peaks(wanted?.filters),hits=[];
    if(!target||(!target.length&&!allowFlat)||!db(wanted.preamp)||!Array.isArray(bank))return hits;
    bank.forEach((p,i)=>{
      if(!p||p.invalid||p.autoPre!==0||p.preamp!==wanted.preamp)return;
      const actual=peaks(p.filters);
      if(actual?.length===target.length&&target.every((f,j)=>actual[j]===f))hits.push(i);
    });
    return hits;
  };

  function processing(a,wanted,selected,enabled){
    const fmt=typeof a.audioFormat==='string'?a.audioFormat.trim():'';
    if(a.audio_enable===0||a.dsp_enable===0||/\bDSD/i.test(fmt))return 'bypass';
    // Require an explicit PCM rate. A preview's default 48 kHz is no evidence.
    const model=host.X8LiveModel,hz=model?.pcmRate?.(a);
    if(!hz)return 'unknown';
    if(hz>192000)return 'bypass';
    // Match ignores neutral padding, but a zero-gain peak can still violate
    // the X8's frequency bounds. Only a BYPASS slot has no frequency check.
    const state={...a,peqEnable:enabled};
    return model.playable(state,wanted)&&model.playable(state,selected)?'match':'unknown';
  }

  host.X8Match=function(draft,v,now=Date.now()){
    const fresh=(t,limit)=>Number.isFinite(t)&&t>0&&now>=t&&now-t<limit;
    const a=v?.state,b=v?.peq,wanted=draft?.preset;
    if(v?.previewActive||v?.liveEqAction==='sending'||!v?.connected||v.demo||v.live!==true||a?.device!=='Luxsin-X8'||
       !fresh(v.observed,30000)||!fresh(v.checked,4500))return {status:'offline'};
    const output=draft?.device==='lyd5'?0:draft?.device==='t5'?2:null;
    if(output===null||!integer(a.output,0,3)||!integer(a.version,0,4294967295))return {status:'unknown'};
    if(output!==a.output)return {status:'route'};
    if(!fresh(v.eqAt,30000)||v.eqLoading||v.eqError||v.peqAction==='sending'||
       v.peqAction==='verifying'||v.volumeAction==='sending'||!Array.isArray(b?.peq)||
       !b.peq.length||b.peq.length>512)return {status:'unread'};
    // Monitor reconciles these fields. Recheck every shared selector here so
    // a partial or conflicting pair of snapshots cannot appear to match.
    for(const key of ['msgCount','peqSelect','peqEnable']){
      if(a[key]!==undefined&&b[key]!==undefined&&a[key]!==b[key])return {status:'unread'};
    }
    const count=b.msgCount===undefined?a.msgCount:b.msgCount;
    const slot=b.peqSelect===undefined?a.peqSelect:b.peqSelect;
    if((count!==undefined&&!integer(count,-2147483648,4294967295))||
       !integer(slot,0,b.peq.length-1))return {status:'unread'};
    const p=b.peq[slot];
    if(!p||p.invalid||typeof p.name!=='string')return {status:'unread'};
    const target=peaks(wanted?.filters),actual=peaks(p.filters);
    if(!target||(!target.length&&!draft.editor)||!db(wanted.preamp)||!actual)return {status:'unknown',slot};
    if(target.length!==actual.length||target.some((f,i)=>f!==actual[i]))return {status:'filters',slot};
    if(p.autoPre===1)return {status:'auto',slot};
    if(!db(p.preamp))return {status:'unknown',slot};
    if(p.preamp!==wanted.preamp)return {status:'preamp',slot};
    const enabled=b.peqEnable===undefined?a.peqEnable:b.peqEnable;
    if(enabled===0)return {status:'off',slot};
    if(enabled!==1||p.autoPre!==0)return {status:'unknown',slot};
    return {status:processing(a,wanted,p,enabled),slot};
  };
})(window);
