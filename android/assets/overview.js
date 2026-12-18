// All overview values are observed or explicitly identified as a model.
// The hardware, physical mute and SPL cannot be inferred from an index.
window.X8Overview=function({$,esc,icon,age,format,names,routes,yes,actions}){
  const dashboard=$('dashboard');
  let last='', cachedArc={};
  function gauge(value,stale){
    const valid=Number.isInteger(value)&&value>=0&&value<=200;
    // 270° around a fixed index. A zero reading lights no segments.
    const segments=valid?Math.round(value*80/200):0;
    const key=(valid?'v':'empty')+segments;
    if(cachedArc.key!==key){
      let bars='';
      for(let j=0;j<80;j++){
        const long=j%10===0||j===79;
        bars+='<path class="'+(j<segments?'lit':'unlit')+'" transform="rotate('+(-135+j*270/79).toFixed(2)+' 92 92)" d="M92 8v'+(long?14:9)+'" stroke-width="'+(long?3.1:2.4)+'"/>';
      }
      cachedArc={key,bars};
    }
    const angle=valid?(value*1.35-135):0;
    return '<div class="dialWrap"><button id="volMinus" class="nudge" aria-label="Lower volume">'+icon('minus')+'</button>'+
      '<div class="meter" id="volumeDial" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Volume index" aria-valuemin="0" aria-valuemax="200" '+
      (valid?'aria-valuenow="'+value+'"':'aria-valuetext="Unknown"')+'>'+
      '<svg viewBox="0 0 184 184" aria-hidden="true"><g stroke-linecap="round">'+cachedArc.bars+'</g></svg>'+
      '<div class="dialCap"><div class="notch" style="transform:rotate('+angle+'deg)" '+(!valid?'hidden':'')+'></div>'+
      '<div class="dialFace"><small>'+(stale?'LAST KNOWN':'VOLUME')+'</small><strong>'+(valid?value:'—')+'</strong><span>Raw index</span></div></div>'+
      '</div><button id="volPlus" class="nudge" aria-label="Raise volume">'+icon('plus')+'</button></div>';
  }
  function port(label,value,type){
    return '<div class="port">'+icon(type)+'<div><small>'+label+'</small><strong>'+esc(value||'Unknown')+'</strong></div></div>';
  }
  // A compact log-frequency plot of the selected filters with 0 dB preamp.
  // Retain every sample including the exact filter centres.
  function curve(p,rate){
    if(!p||p.invalid||!Array.isArray(p.filters))return '';
    const m=window.X8EQ.response({...p,preamp:0},rate);
    if(!m.points.length)return '';
    // Leave a fixed gutter for the zero line label, even on narrow phones.
    const w=292, end=m.points[m.points.length-1][0];
    const limit=Math.max(4,...m.points.map(pair=>Math.abs(pair[1])));
    const x=hz=>2+(w-4)*Math.log(hz/20)/Math.log(end/20);
    const coords=m.points.map(([hz,g])=>x(hz).toFixed(2)+' '+(36-g*31/limit).toFixed(2));
    const d='M'+coords.join('L');
    const marks=[20,100,1000,10000].filter(hz=>hz<=end).map(hz=>{
      const pos=x(hz).toFixed(1);
      return '<path d="M'+pos+' 5v62" class="ruler"/><text x="'+pos+'" y="83" text-anchor="'+(hz===20?'start':hz>0.8*end?'end':'middle')+'">'+(hz>=1000?hz/1000+'k':hz)+'</text>';
    }).join('');
    return '<svg class="miniCurve" viewBox="0 0 326 88" role="img" aria-label="Modeled EQ filter curve at '+rate+' Hz, preamp excluded. Horizontal axis in hertz.">'+
      '<defs><linearGradient id="overviewGold" x2="0" y2="1"><stop stop-color="#ffc879" stop-opacity=".33"/><stop offset="1" stop-color="#ffc879" stop-opacity=".015"/></linearGradient></defs>'+
      marks+'<path d="M2 36H290" stroke="#575753" stroke-dasharray="3 4"/>'+
      '<path d="'+d+' L290 68H2Z" fill="url(#overviewGold)"/><path d="'+d+'" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round"/>'+
      '<text x="324" y="40" text-anchor="end">0 dB</text></svg>';
  }
  function render(v){
    const a=v.state, stale=!v.demo&&!v.live, f=format(a.audioFormat);
    const fresh=!stale&&v.eqAt&&(v.demo||Date.now()-v.eqAt<30000);
    const bank=fresh?v.peq:null, selected=bank?.peqSelect??a.peqSelect;
    const preset=bank?.peq[selected];
    const key=JSON.stringify([a.input,a.output,a.volume,a.audioFormat,a.uac_ver,a.peqSelect,a.peqEnable,a.audio_enable,
      a.dsp_enable,v.peqAction,stale,v.demo,v.eqLoading,v.eqError,v.eqAt,!!bank,v.events[0]?.time]);
    if(key===last){tick(v);return;}
    last=key;
    const focus=dashboard.contains(document.activeElement)?document.activeElement.id:'';
    const enabled=bank?.peqEnable??a.peqEnable;
    const rate=f.hz&&!f.direct?f.hz:48000;
    const model=curve(preset,rate);
    const title=stale?'Waiting for X8':bank&&!bank.peq.length?'Empty preset bank':
      preset?.name||(Number.isInteger(selected)?'Preset index '+selected:'EQ presets');
    const checking=v.peqAction==='sending'||v.peqAction==='verifying';
    const bypass=f.direct||a.audio_enable===0||a.dsp_enable===0;
    const tag=stale?'EQ unknown':checking?'Checking PEQ…':f.direct||(enabled===1&&bypass)?'Check bypass':enabled===1?'EQ on':enabled===0?'EQ off':'EQ unknown';
    const dsp=a.dsp_enable;
    const plotLabel='Filters only · '+rate/1000+' kHz'+(!f.hz||f.direct?' ref.':'');
    const presetData=model?plotLabel:stale?'Last status retained':v.eqLoading?'Reading presets…':
      v.eqError?'Preset read failed':!bank?'Curve not loaded':preset?'Curve unavailable':'No selected preset';
    const disabled=v.eqLoading||stale;
    const load=!model&&!stale&&!v.demo&&!bank;
    const gain=preset?.preamp;
    const routeIcon=a.output===2?'hp':routes[a.output]?'spk':'mix';
    const sourceIcon=['usb','usb','coax','signal','bluetooth','chip'][a.input]||'signal';
    dashboard.classList.toggle('old',stale);
    dashboard.innerHTML='<div class="panel signalPanel"><div class="ports">'+port('INPUT',names[a.input],sourceIcon)+
      '<div class="routeLine">'+icon('signal')+'</div>'+port('OUTPUT',routes[a.output],routeIcon)+'</div>'+
      '<div class="instrument">'+gauge(a.volume,stale)+'<div id="volHint"><button id="volLock" disabled></button><span id="volState" role="status"></span></div></div>'+
      '<div class="formatLine">'+icon('signal')+'<strong>'+esc(a.audioFormat||'Format unknown')+'</strong><span class="mark '+(!stale&&dsp===1&&!f.direct?'green':'')+'">DSP '+yes(dsp)+'</span></div></div>'+
      '<div class="panel presetCard"><button id="peqLink"><span class="presetId"><small>PARAMETRIC EQ</small><strong'+(preset?.name?' translate="no"':'')+'>'+esc(title)+'</strong></span>'+
      '<span class="mark '+(bypass?'warn':!checking&&!stale&&enabled===1?'green':'')+'">'+tag+'</span>'+icon('next')+'</button>'+
      (model?'<button id="openCurve" aria-label="Inspect selected EQ preset">'+model+'</button>':'')+
      '<div class="meta"><span>'+esc(presetData)+'</span>'+
      (load?'<button id="loadCurve" '+(disabled?'disabled':'')+'>'+icon('refresh')+(v.eqError?'Retry':'Load curve')+'</button>':
      model&&Number.isFinite(gain)?'<span>'+(preset.autoPre===1?'Auto preamp ':'Preamp ')+(gain>0?'+':'')+gain+' dB</span>':'')+'</div>'+
      '<div class="eqActions"><button id="quickCompare">'+icon('layers')+'Compare EQ</button>'+
      '<button id="quickStudio">'+icon('spark')+'AI EQ</button></div></div>';
    $('peqLink').onclick=actions.bank;
    if($('openCurve'))$('openCurve').onclick=actions.bank;
    $('quickCompare').onclick=actions.compare;
    $('quickStudio').onclick=actions.studio;
    if($('loadCurve'))$('loadCurve').onclick=actions.load;
    tick(v);
    if(focus&&$(focus))$(focus).focus({preventScroll:true});
  }
  function detail(v){
    const a=v.state;
    if(!a)return;
    const stale=!v.demo&&!v.live;
    $('routeDetail').innerHTML='<div class="overviewStatus"><div><span>USB mode</span><strong>'+esc(['UAC 2.0','UAC 1.0'][a.uac_ver]||'Unknown')+'</strong></div>'+
      '<div><span>Processing</span><strong>'+yes(a.audio_enable)+'</strong></div>'+
      '<div><span>'+(stale?'Last status':'Last read')+'</span><strong id="lastRead"></strong></div></div>';
    tick(v);
  }
  function tick(v){
    if($('lastRead'))$('lastRead').textContent=v.demo?'Demo':age(v.live?v.checked:v.observed);
  }
  return {render,detail,reset(){last='';dashboard.textContent='';$('routeDetail').textContent='';}};
};
