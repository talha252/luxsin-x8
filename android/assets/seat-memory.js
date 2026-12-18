'use strict';
// Call reload after Android has checked the saved X8 identity. Polling the
// dial should never cross the preferences bridge or write to the X8.
window.X8SeatMemory=(()=>{
  const M=window.X8LevelModel;
  let cached;
  const valid=(reading,refVol)=>Number.isFinite(reading)&&reading>=0&&reading<=130&&
    Number.isFinite(refVol)&&refVol>=-99.5&&refVol<=0&&Number.isInteger(refVol*2);

  function reload(){
    cached=null;
    try{
      const raw=window.X8?.getSeatReference?.();
      if(typeof raw!=='string'||!raw||raw.length>256)return false;
      const data=JSON.parse(raw);
      if(data?.schema!==1||Object.keys(data).length!==4||!valid(data.reading,data.refVol)||
         typeof data.signature!=='string'||!/^[0-9a-f]{16}$/.test(data.signature))return false;
      cached=data;
      return true;
    }catch(_){return false;}
  }
  function stored(){return cached===undefined?reload():!!cached;}
  function write(next){
    try{
      if(window.X8?.setSeatReference?.(next?JSON.stringify(next):'')!==true)return false;
      cached=next;
      return true;
    }catch(_){return false;}
  }

  // Two 32-bit consistency checks omit raw filter values and device details
  // from storage. Android handles device identity separately.
  function signature({setup,curve},{reading,refVol}){
    const text=JSON.stringify([setup,curve,reading,refVol]);
    let fnv=0x811c9dc5,djb=5381;
    for(let i=0;i<text.length;i++){
      const c=text.charCodeAt(i);
      fnv=Math.imul(fnv^c,16777619);
      djb=Math.imul(djb,33)^c;
    }
    const hex=n=>(n>>>0).toString(16).padStart(8,'0');
    return hex(fnv)+hex(djb);
  }
  function current(v,metres,switchDb){
    const a=v?.state,now=Date.now();
    const fresh=(stamp,age)=>Number.isFinite(stamp)&&stamp>0&&now>=stamp&&now-stamp<age;
    if(!v?.connected||!v.live||v.demo||a?.device!=='Luxsin-X8'||a.output!==0||
       !Number.isInteger(a.input)||a.input<0||a.input>5||!Number.isInteger(a.version)||
       typeof a.audioFormat!=='string'||!a.audioFormat.trim()||
       !fresh(v.checked,4500)||!fresh(v.observed,30000)||v.diagnostic?.running||
       v.previewActive||v.peqAction==='verifying'||v.peqAction==='sending'||
       v.liveEqAction==='sending'||v.controlAction==='sending'||v.volumeAction==='sending')return null;
    const vol=M.scaleDb(a.volume),setup=M.seatSetup(a,metres,switchDb);
    if(vol===null||!setup)return null;
    const curve=M.seatCurve(v,now);
    return curve?{setup,curve,vol}:null;
  }
  function save(v,ref,metres,switchDb){
    if(!ref||!valid(ref.reading,ref.refVol)||v?.turning||v?.busy)return false;
    const live=current(v,metres,switchDb);
    if(!live||ref.refVol!==live.vol||ref.setup!==live.setup||ref.curve!==live.curve)return false;
    return write({schema:1,reading:ref.reading,refVol:ref.refVol,signature:signature(live,ref)});
  }
  function restore(v,metres,switchDb){
    if(!stored())return null;
    const live=current(v,metres,switchDb);
    if(!live||cached.signature!==signature(live,cached))return null;
    const {reading,refVol}=cached;
    if(M.seat({vol:live.vol,reading,refVol}).error)return null;
    return {setup:live.setup,curve:live.curve,reading,refVol};
  }
  return Object.freeze({reload,stored,save,restore,forget:()=>write(null)});
})();
