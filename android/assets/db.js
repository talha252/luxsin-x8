'use strict';
// Coordinates are presentation only. The X8, slider and guarded commands still use
// the complete 0…200 index. Keep these breakpoints in sync with DialReading.java.
window.X8Db=(()=>{
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const format=n=>String(n).replace('-','−').replace('.',t('.',','));
  const fraction=n=>n<=120 ? n/600 : n<=170 ? .20+(n-120)*.013 : .85+(n-170)*.005;
  const defaults=Object.freeze({schema:1,metres:3.5,full:4.2,signal:-18,trim:0,switchDb:-6});
  const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  function valid(p){
    return p?.schema===1&&bounded(p.metres,.5,15)&&bounded(p.full,.01,10)&&
      bounded(p.signal,-60,0)&&bounded(p.trim,-100,0)&&[null,-6,0,6].includes(p.switchDb);
  }
  function profile(){
    try{
      const data=JSON.parse(window.X8?.getListeningProfile?.()||'null');
      if(valid(data))return data;
    }catch(_){}
    return defaults;
  }
  function fresh(v){
    const now=Date.now();
    return !!(v?.connected&&v.live&&!v.demo&&v.state?.device==='Luxsin-X8'&&
      now>=v.checked&&now-v.checked<4500&&now>=v.observed&&now-v.observed<30000);
  }
  function estimate(v,p){
    const a=v?.state;
    if(!fresh(v)||a.output!==0||a.dacVolumeDirect!==0||v.previewActive||
       v.controlAction==='sending'||v.liveEqAction==='sending'||['sending','verifying'].includes(v.peqAction)||
       !valid(p)||p.switchDb===null)return null;
    const vol=window.X8LevelModel.scaleDb(a.volume);
    if(vol===null)return null;
    const r=window.X8LevelModel.settings({...p,vol});
    return r.error||r.headroom||!bounded(r.lo,0,130)?null:r.lo;
  }
  function read(v,info={}){
    const a=v?.state,n=a?.volume;
    const hp=a?.output===2,xlr=a?.output===0,known=Number.isInteger(n)&&n>=0&&n<=200;
    const live=fresh(v),ok=live||v?.demo;
    const heading=!ok?t('LAST KNOWN','SON DEĞER'):hp?'T5':xlr?'LYD 5':a?.output===1?'RCA':'X8';
    const fixed=!hp&&a?.dacVolumeDirect>0;
    if(!known||fixed||!n)return {heading,number:fixed?t('Fixed','Sabit'):'—',
      caption:fixed?t('Passthrough','Doğrudan'):known?t('Minimum','En düşük'):'X8',showDb:false,value:-1};
    const number=format(n/2-100);
    let caption=t('X8 setting','X8 ayarı');
    if(!ok)caption=t('Check X8','X8’i kontrol et');
    else if(v.demo)caption=t('Demo','Demo');
    else if(hp){
      const labels=[t('Low gain','Düşük kazanç'),t('Medium gain','Orta kazanç'),t('High gain','Yüksek kazanç'),t('Gain 3','Kazanç 3')];
      caption=labels[a.dacGain]||t('Headphones','Kulaklık');
    }else if(v.previewActive)caption=t('Preview','Önizleme');
    else if(!info.lockedScreen&&(a.dacVolumeDirect===0||info.estimate)){
      // Linked readings have priority. The model is never a microphone reading.
      const linked=info.estimate;
      const spl=linked!==''&&linked!=null?linked:info.profileEstimate;
      if(spl!=null){
        const rounded=Number.isFinite(Number(spl))?Math.round(Number(spl)):spl;
        caption='≈'+format(rounded)+' dB SPL';
      }
    }
    return {heading,number,caption,showDb:true,value:n};
  }
  return Object.freeze({fraction,defaults,valid,profile,fresh,estimate,read});
})();
