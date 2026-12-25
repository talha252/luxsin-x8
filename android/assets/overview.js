// All overview values are observed or explicitly identified as a model.
// The hardware, physical mute and SPL cannot be inferred from an index.
window.X8Overview=function({$,esc,icon,age,format,names,routes,yes,processing,actions}){
  const dashboard=$('dashboard');
  let last='';
  function gauge(){
    let bars='';
    for(let j=0;j<80;j++){
      const long=j%10===0||j===79;
      bars+='<path class="unlit" transform="rotate('+(-135+j*270/79).toFixed(2)+' 92 92)" d="M92 8v'+(long?14:9)+'" stroke-width="'+(long?3.1:2.4)+'"/>';
    }
    return '<div class="dialWrap">'+
      '<div class="meter" id="volumeDial" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Volume" aria-valuemin="0" aria-valuemax="200">'+
      '<svg viewBox="0 0 184 184" aria-hidden="true"><g stroke-linecap="round">'+bars+'</g></svg>'+
      '<i class="dialMotion" aria-hidden="true"></i><div class="dialCap"><div class="notch" hidden></div>'+
      '<div class="dialFace" translate="no"><small></small><strong></strong><span></span></div></div>'+
      '</div></div>';
  }
  // The same slider element must retain pointer capture through every refresh.
  // Only the reported position moves the golden notch and changes the index.
  function paintGauge(value,stale,sweep=value){
    const knob=$('volumeDial');
    const valid=Number.isInteger(value)&&value>=0&&value<=200;
    const visible=valid&&sweep>=0;
    const state=String(stale)+(valid?value:'?')+'/'+visible;
    if(knob.dataset.state===state)return;
    knob.dataset.state=state;
    if(valid){
      knob.setAttribute('aria-valuenow',value);
      knob.removeAttribute('aria-valuetext');
    }else{
      knob.removeAttribute('aria-valuenow');
      knob.setAttribute('aria-valuetext','Unknown');
    }
    // Stretch the everyday range without changing the gesture or step size.
    // The standalone visualizer demo has no device profile or unit settings.
    const position=visible?(actions.units?window.X8Db.fraction(sweep):sweep/200):0;
    const segments=Math.round(position*80);
    knob.querySelectorAll('svg path').forEach((bar,i)=>{
      const key=i<segments?'lit':'unlit';
      if(!bar.classList.contains(key))bar.setAttribute('class',key);
    });
    const notch=knob.querySelector('.notch');
    notch.hidden=!visible;
    if(visible)notch.style.transform='rotate('+(position*270-135)+'deg)';
    // The standalone visualizer preview has no settings or level estimator.
    if(!actions.units){
      knob.querySelector('small').textContent='VOLUME';
      knob.querySelector('strong').textContent=valid?value/2+'%':'—';
    }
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
  function paintSignal(v,f,stale){
    const a=v.state,dsp=a.dsp_enable;
    const routeIcon=a.output===2?'hp':routes[a.output]?'spk':'mix';
    const sourceIcon=['usb','usb','coax','signal','bluetooth','chip'][a.input]||'signal';
    dashboard.querySelector('.ports').innerHTML=port('INPUT',names[a.input],sourceIcon)+
      (actions.controls?'<button id="quickControls" aria-haspopup="dialog" translate="no">'+icon('mix')+
        '<span>'+(window.X8Locale.get()==='tr'?'Ayarlar':'Controls')+'</span></button>':
        '<div class="routeLine">'+icon('signal')+'</div>')+port('OUTPUT',routes[a.output],routeIcon);
    if($('quickControls')){
      $('quickControls').setAttribute('aria-label',$('quickControls').textContent);
      $('quickControls').onclick=e=>actions.controls(e,'audio');
      const source=dashboard.querySelector('.port'),button=document.createElement('button');
      button.id='quickInput';button.className='port';button.setAttribute('aria-haspopup','dialog');
      button.innerHTML=source.innerHTML;
      button.onclick=e=>actions.controls(e,'input');
      source.replaceWith(button);
    }
    dashboard.querySelector('.formatLine').innerHTML=icon('signal')+'<strong>'+esc(a.audioFormat||'Format unknown')+
      '</strong><span class="mark '+(!stale&&dsp===1&&!f.direct?'green':'')+'">DSP '+yes(dsp)+'</span>'+
      (actions.units?'<button id="quickUnits" aria-label="Dial units" aria-haspopup="dialog">'+icon('dial')+'Units</button>':'');
    if($('quickUnits'))$('quickUnits').onclick=actions.units;
  }
  function paintPreset(v,f,stale,bank,selected){
    const a=v.state,preset=bank?.peq[selected];
    const enabled=bank?.peqEnable??a.peqEnable;
    const rate=f.hz&&!f.direct?f.hz:48000;
    const model=curve(preset,rate);
    const title=stale?'Waiting for X8':bank&&!bank.peq.length?'Empty preset bank':
      preset?.name||(Number.isInteger(selected)?'Preset index '+selected:'EQ presets');
    const checking=v.peqAction==='sending'||v.peqAction==='verifying';
    const bypass=f.direct||a.audio_enable===0||a.dsp_enable===0;
    const alert=!stale&&(bypass||checking);
    const tag=stale?'EQ unknown':enabled===1?'EQ on':enabled===0?'EQ off':'EQ unknown';
    const plotLabel='Filters only · '+rate/1000+' kHz'+(!f.hz||f.direct?' ref.':'');
    const presetData=model?plotLabel:stale?'Last status retained':v.eqLoading?'Reading presets…':
      v.eqError?'Preset read failed':!bank?'Curve not loaded':preset?'Curve unavailable':'No selected preset';
    const disabled=v.eqLoading||stale;
    const load=!model&&!stale&&!v.demo&&!bank;
    const gain=preset?.preamp;
    const card=dashboard.querySelector('.presetCard');
    card.classList.toggle('pendingCurve',load&&!v.eqError);
    const heading=alert?'<small class="eqAttention">'+(checking?'Checking PEQ…':'Check bypass')+'</small>':'<small>PARAMETRIC EQ</small>';
    card.innerHTML='<button id="peqLink"><span class="presetId">'+heading+'<strong'+(preset?.name?' translate="no"':'')+'>'+esc(title)+'</strong></span>'+
      (alert?'':'<span class="mark '+(!stale&&enabled===1?'green':'')+'">'+tag+'</span>')+icon('next')+'</button>'+
      (model?'<button id="openCurve" aria-haspopup="dialog" aria-label="Edit selected EQ preset">'+model+'</button>':'')+
      '<div class="meta"><span>'+esc(presetData)+'</span>'+
      (load?'<button id="loadCurve" '+(disabled?'disabled':'')+'>'+icon('refresh')+(v.eqError?'Retry':'Load curve')+'</button>':
      model&&Number.isFinite(gain)?'<span>'+(preset.autoPre===1?'Auto preamp ':'Preamp ')+(gain>0?'+':'')+gain+' dB</span>':'')+'</div>'+
      '<div class="eqActions'+(actions.modes&&!v.demo?' withModes':'')+'">'+
      (actions.modes&&!v.demo?'<button id="quickModes" aria-haspopup="dialog">'+icon('waves')+'Modes</button>':'')+
      '<button id="quickEdit" aria-haspopup="dialog">'+icon('editCurve')+'Edit EQ</button>'+
      '<button id="quickStudio">'+icon('spark')+'AI EQ</button></div>';
    $('peqLink').onclick=actions.bank;
    if($('openCurve'))$('openCurve').onclick=actions.edit;
    if($('quickModes'))$('quickModes').onclick=actions.modes;
    $('quickEdit').onclick=actions.edit;
    $('quickStudio').onclick=actions.studio;
    if($('loadCurve'))$('loadCurve').onclick=actions.load;
  }
  function render(v){
    const a=v.state, stale=!v.demo&&!v.live, f=format(a.audioFormat);
    const fresh=!stale&&v.eqAt&&(v.demo||Date.now()-v.eqAt<30000);
    const bank=fresh?v.peq:null, selected=bank?.peqSelect??a.peqSelect;
    if(!$('volumeDial')){
      dashboard.innerHTML='<div class="panel signalPanel"><div class="ports"></div>'+
        '<div class="instrument">'+gauge()+'<div id="volHint"><span id="volState" role="status"></span></div></div>'+
        '<div class="formatLine"></div></div><div class="overviewStack"><div class="panel presetCard"></div>'+
        (processing?'<div id="overviewProcessing" translate="no"></div>':'')+'</div>';
      dashboard.scrollTop=0;
    }
    paintGauge(a.volume,stale,actions.units?window.X8Db.read(v).value:a.volume);
    const lang=window.X8Locale?.get();
    // A tone or loudness change can leave every curve and dial key unchanged.
    if(processing)processing(v);
    const key=JSON.stringify([lang,a.input,a.output,a.audioFormat,a.uac_ver,a.peqSelect,a.peqEnable,a.audio_enable,
      a.dsp_enable,v.peqAction,stale,v.demo,v.eqLoading,v.eqError,v.eqAt,!!bank]);
    if(key===last){tick(v);return;}
    last=key;
    const focus=dashboard.contains(document.activeElement)?document.activeElement.id:'';
    dashboard.classList.toggle('old',stale);
    paintSignal(v,f,stale);
    paintPreset(v,f,stale,bank,selected);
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
  return {gauge,paintGauge,render,detail,reset(){last='';dashboard.textContent='';$('routeDetail').textContent='';}};
};
