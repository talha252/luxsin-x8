'use strict';
// The sixteen sound styles stored in the X8 firmware, one tap each.
// They use the Effect setting. The EQ preset bank is never read or written.
window.X8Presets=function({$,ui,icon,modes}){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const C=window.X8Controls;
  // Firmware IDs. The first screen stays short. More shows every style.
  const short=[2,5,0,7,4,6,9];
  const modal=document.createElement('dialog');
  modal.id='presetPicker';modal.setAttribute('translate','no');modal.setAttribute('aria-labelledby','presetTitle');
  document.body.append(modal);
  let owner=null,timer,pending=null,pressed=null,failed=null,all=false;
  const fresh=v=>v.demo||v.live&&!document.hidden&&Date.now()>=v.checked&&Date.now()-v.checked<4500&&
    Date.now()>=v.observed&&Date.now()-v.observed<30000;
  // -1 is Off. Undefined means the X8 did not report a usable state.
  const current=a=>a.effect_enable===0?-1:a.effect_enable===1&&C.effects()[a.effect_value]?a.effect_value:undefined;
  const name=n=>n<0?t('Off','Kapalı'):C.effects()[n];
  // Choose the style before switching the effect on, so the previous style
  // never plays in between. Each write is verified before the next one.
  function step(a,n){
    if(n<0)return a.effect_enable===0?null:['effect_enable',0];
    if(a.effect_value!==n)return ['effect_value',n];
    return a.effect_enable===1?null:['effect_enable',1];
  }
  const blocked=a=>C.restriction(a,'effect_value')||
    (current(a)===undefined||!C.effects()[a.effect_value]?t('The X8 did not report its presets.','X8 hazır ses bilgisini göndermedi.'):'');
  function finish(ok){
    failed=ok?null:{on:current(owner.state)};
    pending=null;
  }
  function advance(){
    const v=owner,next=step(v.state,pending.n);
    if(!next){finish(true);return;}
    if(v.demo){
      const n=pending.n;pending=null;
      v.state={...v.state,...(n<0?{effect_enable:0}:{effect_enable:1,effect_value:n})};
      window.onMonitorChange(v,'demoControl');
      return;
    }
    if(!ui.canControl())return;
    pending.key=next[0];pending.value=next[1];pending.sent=true;
    if(!ui.changeControl(next[0],next[1],v.state))finish(false);
  }
  // A lost reply, an outside change or a pause ends the job without a retry.
  function follow(){
    const v=owner;
    if(v.controlAction==='sending')return;
    if(pending.sent){
      if(v.controlAction!=='verified'||v.state[pending.key]!==pending.value){finish(false);return;}
      pending.sent=false;pending.before=v.state;
    }
    const same=['output','effect_enable','effect_value'].every(k=>pending.before[k]===v.state[k]);
    if(v.previewActive||Date.now()-pending.time>12000||!same){finish(false);return;}
    advance();
  }
  function mount(){
    const names=C.effects(),on=current(owner.state);
    if(on>=0&&!short.includes(on))all=true;
    modal.lang=window.X8Locale.get();
    modal.innerHTML='<div class="row"><h2 id="presetTitle">'+t('Presets','Hazır sesler')+'</h2>'+
      '<button id="presetDone">'+t('Done','Bitti')+'</button></div>'+
      '<p role="status" id="presetMessage"></p><div id="presetTiles">'+
      [-1,...(all?names.keys():short)].map(n=>'<button data-style="'+n+'">'+name(n)+'</button>').join('')+'</div>'+
      '<div class="row presetFooter">'+(all?'':'<button id="presetAll">'+t('More','Daha fazla')+'</button>')+
      (owner.demo?'':'<button id="presetModes">'+t('Speech · Stadium · Music','Konuşma · Stadyum · Müzik')+icon('next')+'</button>')+'</div>';
    $('presetDone').onclick=close;
    if($('presetAll'))$('presetAll').onclick=()=>{all=true;mount();render();$('presetTiles').querySelector('button:enabled')?.focus();};
    if($('presetModes'))$('presetModes').onclick=e=>{if(e.isTrusted&&!pending&&close())modes();};
    for(const b of modal.querySelectorAll('[data-style]')){
      b.onpointerdown=e=>{pressed=e.isTrusted&&e.isPrimary?b:null;};
      b.onpointercancel=()=>{pressed=null;};
      b.onclick=e=>{
        if(!e.isTrusted||(e.detail&&pressed!==b)||pending)return;
        pressed=failed=null;render();
        if(!modal.open||b.disabled)return;
        pending={n:Number(b.dataset.style),time:Date.now(),before:owner.state};
        advance();render();
      };
    }
  }
  function render(){
    if(!modal.open)return;
    const v=ui.view();
    if(v!==owner||!v.state||!v.connected){close();return;}
    if(pending)follow();
    // A fresh reading with a different style replaces the warning.
    if(failed&&failed.on!==current(v.state))failed=null;
    const a=v.state,on=current(a),problem=blocked(a),ready=fresh(v)&&!problem&&!v.previewActive;
    // Routine polling briefly makes the queue busy. Keep the tiles steady and
    // let advance wait for its turn instead of flickering.
    for(const b of modal.querySelectorAll('[data-style]')){
      const n=Number(b.dataset.style);
      b.disabled=!!pending||!ready;
      b.setAttribute('aria-pressed',String(!pending&&n===on));
      b.classList.toggle('pending',pending?.n===n);
    }
    if($('presetModes'))$('presetModes').disabled=!!pending;
    const text=pending?t('Setting ','Ayarlanıyor: ')+name(pending.n)+'…':
      problem||(v.previewActive?t('Restore the saved sound in EQ Studio first.','Önce EQ Stüdyosu’nda kayıtlı sese dön.'):
      !fresh(v)?t('Waiting for the X8…','X8 bekleniyor…'):
      failed?t('Not confirmed. Check the X8, then try again.','Doğrulanamadı. X8’i kontrol edip yeniden dene.'):
      (on<0?t('Tap one to hear it. Loudness may change.','Dinlemek için birine dokun. Ses seviyesi değişebilir.'):
        name(on)+' · '+t('On your X8','X8’de seçili')))+(v.demo&&!problem?' · Demo':'');
    if($('presetMessage').textContent!==text)$('presetMessage').textContent=text;
    $('presetMessage').classList.toggle('warning',!pending&&!!(problem||failed));
  }
  function close(){
    if(!modal.open)return false;
    clearInterval(timer);owner=pending=pressed=null;
    modal.close();modal.textContent='';
    $('quickPresets')?.focus({preventScroll:true});
    return true;
  }
  function open(){
    const v=ui.view();
    if(modal.open||!v.state||!v.connected||document.hidden||$('dashboard').hidden)return;
    owner=v;failed=null;all=false;
    mount();modal.showModal();render();
    timer=setInterval(render,300);
  }
  modal.oncancel=e=>{e.preventDefault();close();};
  return {open,close,update(v,kind){
    if(!modal.open)return;
    if(kind==='pause'&&pending)finish(false);
    render();
  }};
};
