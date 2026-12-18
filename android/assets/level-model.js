'use strict';
// Electrical estimates only. SPL is unweighted.
window.X8LevelModel=(()=>{
  const within=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
  const dbV=v=>20*Math.log10(v), dBP=p=>10*Math.log10(p);
  const switches=[-6,0,6], limits=[3.1,1.5,.775];
  const missing={error:'input'};
  function decimal(raw){
    const s=String(raw).trim().replace('−','-').replace(',','.');
    return /^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)$/.test(s)?Number(s):NaN;
  }
  // Input is RMS per monitor. Approximate the pair as equal-power, incoherent sources.
  function pair(mv,metres,switchDb){
    if(!within(mv,.000001,10000)||!within(metres,.5,15)||
        !(switchDb===null||switches.includes(switchDb)))return missing;
    const one=85+dbV(mv/100),distance=dbV(metres),two=dBP(2);
    const rows=switches.map((gain,i)=>{
      const atOne=one+gain+two;
      if(mv>=limits[i]*1000||atOne>=106)return null;
      return atOne-distance;
    });
    const used=switchDb===null?rows:[rows[switches.indexOf(switchDb)]];
    if(used.includes(null))return {error:'range',rows,mv};
    return {lo:Math.min(...used),hi:Math.max(...used),rows,mv};
  }
  // Signal dB is relative to a full-scale sine (not peak-referenced dBFS or LUFS).
  function settings({vol,signal,trim,full,metres,switchDb}){
    if(!within(vol,-120,0)||!within(signal,-150,3.011)||!within(trim,-100,0)||!within(full,.01,10))return missing;
    const result=pair(1000*full*10**((signal+vol+trim)/20),metres,switchDb);
    if(result.rows){
      const rating=switchDb===null?Math.min(...limits):limits[switches.indexOf(switchDb)];
      result.headroom=full*10**((vol+trim)/20)>=rating;
    }
    return result;
  }
  function seat({vol,refVol,reading}){
    if(!within(vol,-120,0)||!within(refVol,-120,0)||!within(reading,0,130))return missing;
    const value=reading+(vol-refVol);
    return within(value,0,130)?{lo:value,hi:value,delta:vol-refVol}:{error:'range'};
  }
  function t5(value,unit){
    if(!['mW','mV'].includes(unit)||!(Number.isFinite(value)&&value>0))return missing;
    const mw=unit==='mW'?value:value*value/32000;
    if(!within(mw,1e-10,100))return {error:'range'};
    const spl=100+dBP(mw);
    return {lo:spl,hi:spl,mw,mv:Math.sqrt(mw*32000)};
  }
  // The X8 schema in allen2fuc/luxsin-mcp gives the displayed attenuation.
  // Use only after checking the actual display. Index zero may indicate silence.
  function scaleDb(idx){
    return Number.isInteger(idx)&&within(idx,1,200)?idx/2-100:null;
  }
  function interpolate(points,idx){
    if(!Array.isArray(points)||points.length!==2||!Number.isInteger(idx))return null;
    const [a,b]=points;
    if(![a,b].every(p=>p&&Number.isInteger(p.index)&&within(p.index,1,200)&&within(p.db,-120,0))||
       a.index>=b.index||a.db>=b.db||idx<a.index||idx>b.index)return null;
    return a.db+(idx-a.index)*(b.db-a.db)/(b.index-a.index);
  }
  // Keep the original setup key on older firmware that reports none of the
  // additional fields. A missing value and a reported zero remain distinct.
  function processingKey(a){
    const route=[a.version,a.input,a.output,a.dacVolumeDirect,a.dacGain,
      a.balance,a.peqEnable,a.peqSelect,a.dsp_enable,a.audio_enable,a.effect_enable,a.effect_value,
      a.loudness_enable,a.dreMode,a.crossfeed_enable,a.crossfeed_value,a.width_enable,a.width_value,
      a.color_enable,a.scene_enable];
    const details=[a.color_bass_gain,a.color_mid_gain,a.color_treble_gain,a.loudness_bass_gain,
      a.loudness_treble_gain,a.loudness_threshold_gain,a.scene_value];
    if(details.some(Number.isInteger))route.push(...details);
    return JSON.stringify(route);
  }

  // A saved or session-only measurement already includes the effects of the
  // seat and rear switches. Check them for equality without adding gain again.
  function seatSetup(a,metres,switchDb){
    if(!a||a.dacVolumeDirect!==0||![0,1].includes(a.output)||![0,1].includes(a.peqEnable)||
       !within(metres,.5,15)||!switches.includes(switchDb))return null;
    return JSON.stringify([processingKey(a),a.audioFormat,a.pcm,a.uac_ver,metres,switchDb,
      a.xlr,a.hearing_enable,a.hearing_select,a.crossfeed_custom_fc,a.crossfeed_custom_gain,
      a.hdmiType,a.hdmimutepolar]);
  }
  function seatCurve(v,now){
    const a=v.state,b=v.peq;
    if(a?.peqEnable===0)return 'off';
    // A selected number alone cannot identify edits made inside that slot.
    if(a?.peqEnable!==1||!b||v.eqError||!within(now-v.eqAt,0,29999)||!v.eqAt||
       !Number.isInteger(a.msgCount)||a.msgCount!==b.msgCount||b.peqEnable!==1||
       !Number.isInteger(a.peqSelect)||a.peqSelect!==b.peqSelect)return null;
    const p=b.peq?.[a.peqSelect];
    if(!p||p.invalid||!Number.isFinite(p.preamp)||!Array.isArray(p.filters))return null;
    return JSON.stringify([p.preamp,p.autoPre,p.filters.map(f=>[f.type,f.fc,f.gain,f.q])]);
  }

  // One watcher per confirmed setup. The first readable bank on the same
  // route establishes the reference. Keep the last comparison across volume
  // counter changes, which temporarily drop the bank. Never persist filters.
  function presetWatch(){
    let reference=null,lastBank=null,unchanged=true;
    return v=>{
      const b=v.peq;
      if(!b){
        lastBank=null;
        if(v.eqError)unchanged=false;
        return unchanged;
      }
      if(lastBank===b)return unchanged;
      lastBank=b;
      const a=v.state,slot=b.peqSelect??a.peqSelect;
      const enabled=b.peqEnable??a.peqEnable;
      if(enabled===0){
        if(reference===null)reference='off';
        return unchanged=reference==='off';
      }
      const row=b.peq?.[slot];
      if(!Number.isInteger(slot)||!row||row.invalid||!Array.isArray(row.filters))return unchanged=false;
      const current=JSON.stringify([enabled,slot,row.preamp,row.autoPre,
        row.filters.map(f=>[f.type,f.fc,f.gain,f.q])]);
      if(reference===null)reference=current;
      return unchanged=reference===current;
    };
  }
  return Object.freeze({decimal,pair,settings,seat,t5,interpolate,scaleDb,processingKey,presetWatch,seatSetup,seatCurve});
})();
