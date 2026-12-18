'use strict';
// One foreground confirmation owns both parts of a new preset application.
// Only the verified create reply can initiate the second command.
window.X8EqSetup=function({$,ui,icon}){
  const model=window.X8LiveModel;
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const sheet=document.createElement('dialog');
  sheet.id='eqSetup';
  sheet.setAttribute('translate','no');
  sheet.setAttribute('aria-labelledby','setupTitle');
  document.body.append(sheet);
  let draft,connection,done,timer,pending,pressed,issue,seenState,seenBank;
  const output=()=>draft.device==='lyd5'?0:2;
  const current=v=>v===connection&&v.connected&&!v.demo&&v.state&&
    (draft.saved?!$('equalizer').hidden:done?!$('dashboard').hidden:!$('studio').hidden);
  function say(id,text){if($(id).textContent!==text)$(id).textContent=text;}
  function close(){
    if(!draft)return false;
    const onReturn=current(ui.view())&&done;
    clearInterval(timer);
    draft=connection=done=pending=pressed=null;
    sheet.close();sheet.textContent='';
    if(onReturn&&!document.hidden)onReturn();
    return true;
  }
  function result(v){
    if(issue)return {key:'error'};
    if(pending||['sending','verifying'].includes(v.peqAction))return {key:'sending'};
    if(!v.live||document.hidden)return {key:'offline'};
    if(v.previewActive)return {key:'preview'};
    if(v.state.output!==output())return {key:'route'};
    if(v.eqError)return {key:'invalid'};
    if(!seenState||!seenBank||v.eqLoading||!v.peq)return {key:'reading'};
    if(!ui.canLiveEq())return {key:'invalid'};
    const target=model.target(v.peq,draft);
    if(!target)return {key:'invalid'};
    const {slot,preset}=target;
    if(slot===-1)return {key:v.peq.peq.length>=50?'full':'create',preset};
    if(slot!==v.peq.peqSelect)return {key:'select',slot,preset};
    const key=draft.saved?(v.peq.peqEnable===0?'off':model.playable(v.state,preset)?'match':'bypass'):
      window.X8Match(draft,v).status;
    return {key,slot,preset};
  }
  function render(v){
    const action=result(v),{key,preset}=action;
    const label={create:t('Create & apply','Oluştur ve uygula'),select:t('Select on X8','X8’de seç'),
      off:t('Enable PEQ','PEQ’yu aç')}[key];
    const info={
      reading:t('Reading X8 presets…','X8 profilleri okunuyor…'),
      offline:t('Waiting for a live X8 reading.','X8’den güncel veri bekleniyor.'),
      route:output()===0?t('Select XLR on the X8 for LYD 5.','LYD 5 için X8’de XLR çıkışını seç.'):
        t('Select Headphones on the X8 for T5.','T5 için X8’de kulaklık çıkışını seç.'),
      preview:t('End the preview in Live A/B with Hear A first.','Önce Canlı A/B’de A’yı dinle ile önizlemeyi bitir.'),
      invalid:v.state.dacVolumeDirect===1&&output()===0?
        t('Fixed XLR output. Use variable volume on the X8.','XLR çıkışı sabit. X8’de değişken ses düzeyini seç.'):
        t('Couldn’t verify the output and preset list. Refresh to check again.','Çıkış ve profil listesi doğrulanamadı. Yeniden kontrol et.'),
      full:t('All 50 slots are in use. Manage your presets in Live A/B.','50 yuva da dolu. Profilleri Canlı A/B’de yönet.'),
      create:t('Save as a new preset, then select it. Loudness may change.','Yeni profil olarak kaydet ve seç. Ses seviyesi değişebilir.'),
      select:draft.saved?t('Switch to this saved preset. Loudness may change.','Bu kayıtlı profile geç. Ses seviyesi değişebilir.'):
        t('This saved preset matches your curve and preamp. Loudness may change.','Eğri ve ön kazanç bu profille eşleşiyor. Ses seviyesi değişebilir.'),
      sending:pending?.op==='create'?t('Saving and checking the new preset…','Yeni profil kaydedilip kontrol ediliyor…'):
        t('Checking the change on the X8…','Değişiklik X8’de kontrol ediliyor…'),
      off:t('Selection verified. PEQ is off. Enabling it may change loudness.','Seçim doğrulandı. PEQ kapalı. Açınca ses seviyesi değişebilir.'),
      bypass:t('Selection verified. The current signal may bypass EQ.','Seçim doğrulandı. Mevcut sinyal EQ’yu atlayabilir.'),
      unknown:t('Selection verified. EQ processing is unconfirmed.','Seçim doğrulandı. EQ işlemesi doğrulanamadı.'),
      match:t('Selection verified on the X8. PEQ is on.','Seçim X8’de doğrulandı. PEQ açık.'),
      error:issue
    };
    const b=seenBank&&v.live&&!v.eqLoading&&v.peq;
    say('setupCurrent',b?.peq?.[b.peqSelect]?.name||'—');
    say('setupName',preset?.name||pending?.name||draft.preset.name);
    say('setupResult',info[key]||info.invalid);
    sheet.dataset.result=key;
    const button=$('setupOpen');
    button.hidden=!label;
    button.disabled=!label||(key==='off'&&!ui.canEnablePeq());
    button.intent=label?JSON.stringify([key,action.slot,preset.name,v.state,v.peq]):null;
    say('setupLabel',label||'');
    $('setupCheck').disabled=!!pending||!v.live||v.eqLoading||key==='sending';
    return action;
  }
  function failure(reason){
    issue=reason==='backup'?t('Backup failed. No preset was created.','Yedekleme başarısız. Profil oluşturulmadı.'):
      reason==='changed'?t('X8 settings changed. Refresh before applying.','X8 ayarları değişti. Uygulamadan önce yenile.'):
      t('Change unconfirmed. Refresh to check the X8 before trying again.','Değişiklik doğrulanamadı. Yeniden denemeden önce X8’i kontrol et.');
    pending=null;
  }
  function send(op,preset,slot){
    pending={op,name:preset.name};
    const ok=op==='enable'?ui.enablePeq():ui.liveEq(op==='create'?{op,preset}:{op,slot});
    if(!ok)failure('changed');
  }
  function finish(v){
    const {op,name}=pending;
    pending=null;
    // Monitor has already compared all original records, the added curve,
    // the selectors and audio route. Find its actual index after insertion.
    if(v.liveEqAction!=='verified')return failure(v.liveEqAction);
    if(document.hidden||!ui.canLiveEq()||v.previewActive||v.state.output!==output())return failure('changed');
    const target=model.target(v.peq,draft);
    if(!target||target.slot<0||target.preset.name!==name)return failure('changed');
    if(target.slot===v.peq.peqSelect)return;
    if(op!=='create')return failure('changed');
    send('select',target.preset,target.slot);
  }
  function update(v,kind){
    if(!draft)return;
    if(!current(v)){close();return;}
    if(kind==='pause'||kind==='error'||document.hidden){
      pressed=null;seenState=seenBank=false;
      if(pending)failure();
    }else if(kind==='state')seenState=true;
    else if(kind==='peq')seenBank=seenState&&!!v.peq&&!!v.eqAt;
    if(pending?.op==='enable'){
      if(!['verifying','sending'].includes(v.peqAction)){
        if(v.peqAction||v.peq?.peqEnable!==1)failure(v.peqAction);
        else pending=null;
      }
    }else if(pending&&kind==='liveEq')finish(v);
    if(draft)render(v);
  }
  function check(){
    const v=ui.view();
    if(!draft||!current(v)||document.hidden||!v.live||pending)return;
    seenState=seenBank=false;issue=pressed=null;
    ui.refresh();ui.eq(true);update(v,'check');
  }
  function apply(e){
    const btn=e.currentTarget,v=ui.view();
    if(!e.isTrusted||!draft||!sheet.open||!current(v)||pending||btn.disabled||btn.hidden)return;
    const before=btn.intent,{key,preset,slot}=render(v);
    if(!before||before!==btn.intent||btn.disabled||(e.detail&&pressed!==before))return;
    pressed=null;
    send(key==='off'?'enable':key,preset,slot);
    if(draft)render(v);
  }
  function open(value,callback){
    const v=ui.view();
    if(draft||!value?.preset||!['t5','lyd5'].includes(value.device)||!v.connected||v.demo||!v.state||document.hidden)return;
    connection=v;draft=JSON.parse(JSON.stringify(value));done=callback;
    if(!current(v)){draft=connection=done=null;return;}
    seenState=seenBank=false;pending=pressed=issue=null;
    sheet.lang=window.X8Locale.get();
    const strength=[null,t('Gentle','Hafif'),t('Standard','Standart'),t('Strong','Güçlü')][draft.intensity];
    const route=output()===0?'XLR':t('Headphones','Kulaklık');
    sheet.innerHTML='<div class="row"><h2 id="setupTitle">'+t('Apply on X8','X8’e uygula')+'</h2><button id="setupClose">'+t('Done','Bitti')+'</button></div>'+
      '<section class="setupSummary"><small>'+t('Selected on X8','X8’de seçili')+'</small><bdi id="setupCurrent"></bdi>'+
      '<small>'+t('Target preset','Hedef profil')+'</small><div>'+icon(output()===0?'spk':'hp')+'<h3 id="setupName"></h3></div>'+
      '<div><span>'+route+'</span>'+(strength?'<span>'+strength+'</span>':'')+'<span id="setupPre"></span></div></section>'+
      '<div id="setupFeedback"><p role="status" id="setupResult"></p></div>'+
      '<button class="primary" id="setupOpen" hidden>'+icon('layers')+'<span id="setupLabel"></span></button>'+
      '<button id="setupCheck">'+icon('refresh')+'<span>'+t('Refresh','Yenile')+'</span></button>';
    say('setupPre',draft.preset.autoPre===1?t('Auto','Otomatik'):draft.preset.preamp+' dB');
    $('setupClose').onclick=close;
    $('setupOpen').onpointerdown=e=>{pressed=e.isTrusted&&e.isPrimary?e.currentTarget.intent:null;};
    $('setupOpen').onpointercancel=()=>{pressed=null;};
    $('setupOpen').onclick=apply;
    $('setupCheck').onclick=e=>{if(e.isTrusted)check();};
    sheet.oncancel=e=>{e.preventDefault();close();};
    sheet.showModal();
    timer=setInterval(()=>update(ui.view(),'time'),1000);
    update(v,'open');check();
  }
  return {open,close,update};
};
