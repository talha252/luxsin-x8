'use strict';
// These six switches are the entire direct-write surface of Overview.
// All other edits still use the original review and confirmation dialogs.
window.X8QuickProcessing=function({$,ui,icon,details,controls,format}){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const switches=[
    ['peqEnable','PEQ','PEQ','M2 17h3c4 0 3-11 7-11s3 11 7 11h3M3 21h18'],
    ['color_enable','Tone','Ton','M5 3v4m0 5v9M12 3v10m0 5v3M19 3v2m0 5v11M2.5 9.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M9.5 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16.5 7.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0'],
    ['loudness_enable','Loudness','Loudness','M3 9h4l5-5v16l-5-5H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14'],
    ['width_enable','Width','Genişlik','M2 12h7m-3-4-4 4 4 4m16-4h-7m3-4 4 4-4 4M12 4v16'],
    ['crossfeed_enable','Crossfeed','Crossfeed','M2 6h3c6 0 7 12 13 12h4m-4-4 4 4-4 4M2 18h3c2.2 0 3.3-1.4 4.6-3.2M14 9.5C15.4 7.3 16.6 6 19 6h3m-4-4 4 4-4 4'],
    ['effect_enable','Effect','Efekt','M10 4c1.1 6.4 1.6 7 8 8-6.4 1.1-6.9 1.6-8 8-1-6.4-1.6-6.9-8-8 6.4-1 7-1.6 8-8ZM19 2v5m-2.5-2.5h5M19 17v5m-2.5-2.5h5']
  ];
  const C=window.X8Controls;
  const sheet=document.createElement('dialog');
  sheet.id='processingSheet';
  sheet.setAttribute('translate','no');
  sheet.setAttribute('aria-label','Processing');
  const notice=document.createElement('div');
  notice.id='quickNotice';notice.setAttribute('role','status');
  notice.setAttribute('translate','no');notice.hidden=true;
  document.body.append(sheet,notice);
  let pending=null,pressed=null,sheetOwner=null,hideNotice;
  const visible=()=>!document.hidden&&!$('dashboard').hidden&&$('shade').hidden&&
    !document.querySelector('dialog[open],[role="dialog"]:not([hidden]):not(#sheet)');
  const fresh=v=>v.demo||v.live&&Date.now()>=v.checked&&Date.now()-v.checked<4500&&
    Date.now()>=v.observed&&Date.now()-v.observed<30000;
  function notify(text){
    clearTimeout(hideNotice);notice.textContent=text;notice.hidden=false;
    hideNotice=setTimeout(()=>{notice.hidden=true;},2200);
  }
  function close(){
    if(!sheet.open)return false;
    sheet.close();sheetOwner=null;return true;
  }
  function show(){
    const v=ui.view();
    if(!visible()||!v.state)return;
    sheetOwner=v;
    sheet.setAttribute('aria-label',t('Processing','Ses işleme'));
    sheet.innerHTML='<div class="audioCard">'+details(v)+'</div><div class="qpFoot">'+
      '<button id="processingControls">'+icon('mix')+t('Controls','Ayarlar')+'</button>'+
      '<button id="processingClose" class="primary">'+t('Done','Bitti')+'</button></div>';
    $('processingClose').onclick=close;
    $('processingControls').onclick=e=>{if(e.isTrusted&&close())controls();};
    sheet.oncancel=e=>{e.preventDefault();close();};
    sheet.showModal();
  }
  function mount(row){
    row.setAttribute('role','group');row.lang=window.X8Locale.get();
    row.setAttribute('aria-label',t('Processing','Ses işleme'));
    row.innerHTML=switches.map(([key,en,tr,d])=>
      '<button data-quick-key="'+key+'"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'+
      '<span>'+t(en,tr)+'</span></button>').join('')+
      '<button id="processingDetails" aria-haspopup="dialog" aria-label="'+t('Processing details','Ses işleme ayrıntıları')+'">'+
      '<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path stroke-width="3.5" d="M5 12h.01M12 12h.01M19 12h.01"/></svg>'+
      '<span>'+t('Details','Ayrıntı')+'</span></button>';
    $('processingDetails').onclick=e=>{if(e.isTrusted)show();};
    for(const b of row.querySelectorAll('[data-quick-key]')){
      b.onpointerdown=e=>{pressed=e.isTrusted&&e.isPrimary?b.intent:null;};
      b.onpointercancel=()=>{pressed=null;};
      b.onclick=activate;
    }
  }
  function supported(v,key){
    const a=v.state;
    if(!fresh(v)||v.previewActive||a.dsp_enable!==1||a.audio_enable!==1||format(a.audioFormat).direct)return false;
    if(key==='peqEnable'&&a[key]===0){
      // The bank-aware native enable path verifies the selected preset name
      // and current output. Apply the same route constraints as PEQ off.
      return Number.isInteger(a.peqSelect)&&a.peqSelect>=0&&a.peqSelect<512&&
        C.allowed({...a,peqEnable:1},key,0)&&(v.demo||typeof window.X8?.enablePeq==='function');
    }
    return C.allowed(a,key,1-a[key]);
  }
  function render(v){
    const row=$('overviewProcessing');
    if(!row||!v.state||$('dashboard').hidden)return;
    if(!row.children.length||row.lang!==window.X8Locale.get())mount(row);
    const a=v.state,ready=fresh(v),canSend=v.demo||ui.canControl();
    const signature=JSON.stringify([v.ip,a]);
    for(const [i,[key,en,tr]] of switches.entries()){
      const b=row.children[i],value=a[key],known=ready&&(value===0||value===1);
      const active=known&&value===1,wait=pending?.key===key;
      const enabled=known&&supported(v,key);
      b.disabled=!!pending||!enabled||!canSend;
      b.classList.toggle('pending',wait);
      b.classList.toggle('unsupported',!enabled);
      b.setAttribute('aria-busy',String(wait));
      b.setAttribute('aria-pressed',known?String(active):'mixed');
      const label=t(en,tr);
      const why=wait?t('Checking','Kontrol ediliyor'):!known?t('Unknown','Bilinmiyor'):
        key==='crossfeed_enable'&&a.output!==2?t('Headphones only','Yalnızca kulaklık'):
        !enabled?t('Unavailable','Kullanılamıyor'):active?t('On','Açık'):t('Off','Kapalı');
      b.title=label+' · '+why;
      b.setAttribute('aria-label',b.title);
      b.intent=b.disabled?null:key+'|'+signature;
    }
  }
  function finish(ok){
    const job=pending;pending=null;
    if(!job)return;
    if(!ok)notify(t('Change unconfirmed. Check the X8.','Değişiklik doğrulanamadı. X8’i kontrol et.'));
    else notify(job.label+' · '+(job.value?t('On','Açık'):t('Off','Kapalı')));
  }
  function enable(v){
    if(!ui.canEnablePeq()||!ui.canControl()||!supported(v,'peqEnable')||
       !C.matches(pending.before,v.state)||v.peq?.msgCount!==v.state.msgCount||
       v.peq.peqSelect!==v.state.peqSelect){finish(false);return;}
    pending.stage='enabling';
    if(!ui.enablePeq())finish(false);
  }
  function activate(e){
    const v=ui.view(),b=e.currentTarget;
    if(!e.isTrusted||!visible()||!document.hasFocus()||!v.state||pending||b.disabled)return;
    const token=b.intent;
    render(v);
    if(!token||token!==b.intent||(e.detail&&pressed!==token))return;
    pressed=null;
    const key=b.dataset.quickKey,value=1-v.state[key],label=b.querySelector('span').textContent;
    if(v.demo){
      v.state={...v.state,[key]:value};
      if(key==='peqEnable')v.peq={...v.peq,peqEnable:value};
      window.onMonitorChange(v,'demoControl');
      notify(label+' · '+(value?t('On','Açık'):t('Off','Kapalı'))+' · Demo');
      return;
    }
    notice.hidden=true;
    pending={v,key,value,label,before:v.state,stage:'control',time:Date.now()};
    if(key==='peqEnable'&&value===1){
      if(ui.canEnablePeq())enable(v);
      else{pending.stage='bank';ui.eq(true);}
    }else if(!ui.changeControl(key,value,v.state))finish(false);
    render(v);
  }
  function update(v,kind){
    if(sheet.open){
      if(sheetOwner!==v||!v.state||kind==='pause'||$('dashboard').hidden)close();
      else if(kind!=='counter'&&kind!=='busy')sheet.querySelector('.audioCard').innerHTML=details(v);
    }
    if(!v.state||kind==='pause'||!visible()){
      pressed=pending=null;notice.hidden=true;return;
    }
    if(!pending)return;
    if(pending.v!==v||kind==='error'||kind==='tab'||v.previewActive){finish(false);return;}
    if(pending.stage==='bank'){
      // Only the immediate read for this tap may continue. No retry after a
      // timeout, another setting change, app switch or stale connection.
      if(!document.hasFocus()||!fresh(v)||!C.matches(pending.before,v.state)||
         Date.now()-pending.time>4500||kind==='state'||v.eqError){finish(false);return;}
      if(kind==='peq')enable(v);
    }else if(pending.stage==='enabling'){
      if(!['sending','verifying'].includes(v.peqAction))
        finish(!v.peqAction&&v.state.peqEnable===1&&v.peq?.peqEnable===1);
    }else if(v.controlAction!=='sending'){
      finish(v.controlAction==='verified'&&v.state[pending.key]===pending.value);
    }
  }
  window.addEventListener('blur',()=>{pressed=null;if(pending?.stage==='bank')pending=null;});
  return {render,update,close};
};
