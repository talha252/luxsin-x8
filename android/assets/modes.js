'use strict';
// Foreground only. The dial and existing EQ chooser keep their original roles.
// A suggested mode targets one verified existing preset, never an array offset
// saved on the phone. No audio settings change on opening or on reconnect.
window.X8Modes=function({$,ui,icon,format,guide,bank}){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const modal=document.createElement('dialog');
  modal.id='modePicker';modal.setAttribute('translate','no');modal.setAttribute('aria-labelledby','modeTitle');
  document.body.append(modal);
  const labels=()=>[
    ['speech','voice',t('Speech','Konuşma'),t('Clear voices','Net konuşmalar')],
    ['stadium','football',t('Stadium','Stadyum'),t('Crowd energy','Tribün coşkusu')],
    ['music','song',t('Music','Müzik'),t('Balanced vocals','Dengeli vokal')]
  ];
  let connection=null,timer,pressed=null,device=null,drafts={},cache=null,snapshot=null;
  const busy=v=>v.peqAction==='sending'||v.peqAction==='verifying';
  const route=v=>v.state?.output===0?'lyd5':v.state?.output===2?'t5':null;
  function close(){
    if(!modal.open)return false;
    clearInterval(timer);
    // Returning to Overview leaves the displayed curve subscribed. Moving
    // to a different tab uses switchTab to change the subscription.
    if(connection===ui.view()&&$('dashboard').hidden)ui.eq(false);
    connection=pressed=cache=snapshot=device=null;
    modal.close();modal.textContent='';
    $('quickPresets')?.focus({preventScroll:true});
    return true;
  }
  function renderRows(){
    const D=window.X8Designer;
    drafts={};
    for(const [key,,name] of labels()){
      if(!device)continue;
      const draft=D.parse(D.listening[key][device]);
      draft.preset.name=(device==='lyd5'?'LYD 5':'T5')+' · '+name;
      drafts[key]=draft;
    }
  }
  function say(el,text){if(el.textContent!==text)el.textContent=text;}
  function renderButtons(v,disabled,signature){
    const b=v.peq;
    let duplicates=false,blocked=false;
    for(const [key] of labels()){
      const btn=$('mode-'+key),hits=snapshot[key]||[],draft=drafts[key];
      const action=disabled?'wait':hits.includes(b.peqSelect)?'selected':
        hits.length>1?'duplicate':!hits.length?'setup':ui.canChoose()?'switch':'blocked';
      duplicates||=action==='duplicate';
      blocked||=action==='blocked';
      btn.dataset.action=action;
      btn.disabled=!['switch','setup','duplicate'].includes(action);
      btn.setAttribute('aria-pressed',String(action==='selected'));
      btn.intent=signature+'|'+key+'|'+action;
      const label={wait:'—',setup:t('Apply on X8','X8’e uygula'),selected:t('Selected','Seçili'),
        switch:t('Switch','Seç'),duplicate:t('Review','İncele'),blocked:t('Check','Kontrol')}[action];
      say(btn.querySelector('strong'),label);
      say(btn.querySelector('small'),draft?(action==='switch'||action==='selected'?
        t('Slot ','Yuva ')+((action==='selected'?b.peqSelect:hits[0])+1)+' · ':'')+draft.preset.preamp+' dB':'');
    }
    return {duplicates,blocked};
  }
  // First matching condition wins.
  function modeMessage(v,{waiting,live,ready,problem,duplicates,blocked}){
    const a=v.state;
    return waiting?t('Checking the X8…','X8 kontrol ediliyor…'):
      !live?t('Waiting for a live reading.','Güncel veri bekleniyor.'):
      !device?t('Select XLR or headphones on the X8.','X8’de XLR veya kulaklık seç.'):
      v.previewActive?t('End the Live A/B preview with Hear A first.','Önce Canlı A/B’de A’yı dinle ile önizlemeyi bitir.'):
      problem?t('Switch not confirmed. Check the X8 before retrying.','Geçiş doğrulanamadı. Önce X8’i kontrol et.'):
      v.eqError?t('Couldn’t read presets. Refresh to try again.','Profiller okunamadı. Yeniden dene.'):
      !ready?t('Reading saved presets…','Kayıtlı profiller okunuyor…'):
      a.peqEnable===0?t('PEQ is off. Select a mode, then enable it in EQ presets.','PEQ kapalı. Modu seç, sonra EQ profillerinden aç.'):
      a.dsp_enable===0||a.audio_enable===0||format(a.audioFormat).direct?
        t('Check DSP bypass on the X8.','X8’de DSP bypass ayarını kontrol et.'):
      duplicates?t('Multiple matches. Review the first match before switching.','Birden fazla eşleşme var. Seçmeden önce ilk eşleşmeyi incele.'):
      blocked?t('Check the active slot, preamp and output on the X8.','X8’de seçili profili, ön kazancı ve çıkışı kontrol et.'):
      v.modeResult==='selected'?t('Selection verified on the X8.','Seçim X8’de doğrulandı.'):
      v.modeResult==='restored'?t('Previous preset restored.','Önceki profil geri yüklendi.'):
      t('Switch changes the X8 preset. Loudness may change.','Seç, X8 profilini değiştirir. Ses seviyesi değişebilir.');
  }
  function render(v){
    if(!modal.open)return;
    if(!v.state||v!==connection||v.demo||!v.connected){close();return;}
    if(device!==route(v)){device=route(v);cache=null;pressed=null;renderRows();}
    const a=v.state,b=v.peq,now=Date.now();
    const live=v.live&&!document.hidden&&now>=v.checked&&now-v.checked<4500&&
      now>=v.observed&&now-v.observed<30000;
    const ready=live&&b&&v.eqAt&&now>=v.eqAt&&now-v.eqAt<30000&&!v.eqLoading&&!v.eqError;
    const waiting=busy(v)||v.volumeAction==='sending'||v.diagnostic?.running;
    const disabled=waiting||!ready||!device||v.previewActive;
    const peq=a.peqEnable===1?t('PEQ on','PEQ açık'):a.peqEnable===0?t('PEQ off','PEQ kapalı'):'PEQ —';
    const current=ready?b.peq[b.peqSelect]:null;
    say($('modeOutput'),live?(device==='lyd5'?'LYD 5 · XLR':device==='t5'?t('T5 · Headphones','T5 · Kulaklık'):
      a.output===1?'RCA':'XLR + RCA')+'   /   '+peq:t('Waiting for X8','X8 bekleniyor'));
    say($('modeCurrent'),current&&!current.invalid?current.name||t('Unnamed preset','İsimsiz profil'):'—');
    if(cache!==b||!snapshot){
      cache=b;
      snapshot={};
      for(const key of Object.keys(drafts))snapshot[key]=window.X8ModeSlots(drafts[key].preset,b?.peq);
    }
    const signature=JSON.stringify([a.version,a.output,a.input,a.msgCount,a.volume,a.dacGain,a.dacVolumeDirect,
      a.peqEnable,a.peqSelect,v.eqAt,v.modeResult]);
    const {duplicates,blocked}=renderButtons(v,disabled,signature);
    $('modeUndo').hidden=disabled||!ui.canUndo();
    $('modeUndo').intent=signature+'|undo';
    $('modeRefresh').disabled=!!waiting||!v.live||v.eqLoading;
    $('modeBank').disabled=!!waiting||!v.live;
    const problem=['failed','changed','unconfirmed'].includes(v.modeResult);
    say($('modeMessage'),modeMessage(v,{waiting,live,ready,problem,duplicates,blocked}));
    $('modeMessage').classList.toggle('warning',problem||a.peqEnable===0||blocked||duplicates);
  }
  function activate(e){
    const btn=e.currentTarget,v=ui.view();
    if(!e.isTrusted||!modal.open||v!==connection||document.hidden||btn.disabled)return;
    const shown=btn.intent;
    render(v);
    // A refresh or route change under the finger must not redirect the gesture.
    if(btn.disabled||!modal.open||btn.intent!==shown||(e.detail&&pressed!==btn.intent))return;
    pressed=null;
    if(['setup','duplicate'].includes(btn.dataset.action)){
      const draft=drafts[btn.dataset.key];
      close();guide(draft);return;
    }
    if(btn.dataset.action==='switch'||btn.id==='modeUndo')ui.chooseMode(btn.dataset.key);
  }
  function open(){
    const v=ui.view();
    if(modal.open||!v.state||v.demo||!v.connected||document.hidden||$('dashboard').hidden)return;
    connection=v;device=route(v);renderRows();
    modal.lang=window.X8Locale.get();
    modal.innerHTML='<div class="row"><h2 id="modeTitle">'+t('Listening modes','Dinleme modları')+'</h2>'+
      '<button id="modeDone">'+t('Done','Bitti')+'</button></div>'+
      '<div id="modeOutput"></div><div id="modeLabel">'+t('Selected on X8','X8’de seçili')+
      '<bdi id="modeCurrent"></bdi></div><div id="modeRows">'+labels().map(([key,symbol,name,description])=>
        '<button class="modeItem" data-key="'+key+'" id="mode-'+key+'">'+icon(symbol)+
        '<span><b>'+name+'</b><em>'+description+'</em></span><span><strong></strong><small></small></span></button>').join('')+
      '</div><p role="status" id="modeMessage"></p><div class="row modeFooter">'+
      '<button id="modeRefresh" aria-label="'+t('Refresh presets','Profilleri yenile')+'">'+icon('refresh')+'</button>'+
      '<button id="modeBank">'+t('EQ presets','EQ profilleri')+icon('next')+'</button>'+
      '<button id="modeUndo" data-key="undo" hidden>'+t('Undo','Geri al')+'</button></div>';
    $('modeDone').onclick=close;
    $('modeRefresh').onclick=e=>{if(e.isTrusted&&!busy(v)){v.modeResult='';ui.refresh();}};
    $('modeBank').onclick=e=>{if(e.isTrusted&&!busy(v)){close();bank();}};
    for(const btn of modal.querySelectorAll('[data-key]')){
      btn.onpointerdown=e=>{pressed=e.isTrusted&&e.isPrimary?btn.intent:null;};
      btn.onpointercancel=()=>{pressed=null;};
      btn.onclick=activate;
    }
    modal.oncancel=e=>{e.preventDefault();close();};
    modal.showModal();render(v);
    timer=setInterval(()=>render(ui.view()),750);
    ui.eq(true);
  }
  return {open,close,update:render};
};
