'use strict';
// A temporary copy-and-check sheet. Opening the editor hands off to the system
// browser. Only the X8's selected slot can satisfy the read-only check.
window.X8EqSetup=function({$,ui,icon}){
  let draft=null,connection=null,reading=false,seenState=false,seenBank=false;
  let copied=false,timer=null,returnToModes=null;
  const sheet=document.createElement('dialog');
  sheet.id='eqSetup';
  sheet.setAttribute('translate','no');
  sheet.setAttribute('aria-labelledby','setupTitle');
  document.body.append(sheet);
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const output=()=>draft.device==='lyd5'?0:2;
  function say(id,text){if($(id).textContent!==text)$(id).textContent=text;}
  function close(){
    if(!draft)return false;
    clearInterval(timer);draft=connection=null;
    if($('studio').hidden)ui.eq(false);
    sheet.close();sheet.textContent='';
    const done=returnToModes;returnToModes=null;
    if(done)done();
    else if(!$('studio').hidden)$('setupEQ').focus({preventScroll:true});
    return true;
  }
  function current(v){
    return v===connection&&v.connected&&!v.demo&&!$('studio').hidden;
  }
  function result(v){
    if(!current(v)||document.hidden)return 'offline';
    const key=window.X8Match(draft,v).status;
    if(key==='offline'||key==='route')return key;
    if(reading||v.eqLoading)return 'reading';
    return seenBank?key:'unread';
  }
  function update(v,kind){
    if(!draft)return;
    if(!current(v)){close();return;}
    if(kind==='pause'||kind==='peq')$('setupHint').hidden=true;
    if(kind==='pause'||kind==='error'){
      reading=seenState=seenBank=false;
    }else if(kind==='state'){
      // Never count the bank cached before switching to Luxsin as a new check.
      seenState=true;
      if(!v.eqAt)seenBank=false;
    }else if(kind==='peq'){
      reading=false;seenBank=seenState&&!!v.peq&&!!v.eqAt;
    }
    const key=result(v),speaker=output()===0;
    const info={
      reading:t('Checking the selected preset…','Seçili profil kontrol ediliyor…'),
      offline:t('Waiting for a live X8 reading.','X8’den güncel veri bekleniyor.'),
      route:speaker?t('Select XLR on the X8 for LYD 5.','LYD 5 için X8’de XLR çıkışını seç.'):
        t('Select Headphones on the X8 for T5.','T5 için X8’de kulaklık çıkışını seç.'),
      unread:t('Preset unavailable. Check again after saving.','Profil okunamadı. Kaydettikten sonra tekrar kontrol et.'),
      filters:copied?t('Different filters. Save and select the new preset.','Filtreler farklı. Yeni profili kaydet ve seç.'):
        t('The selected X8 preset has different filters.','X8’deki seçili profilin filtreleri farklı.'),
      preamp:t('Filters match. Set the manual preamp to ','Filtreler eşleşti. Manuel ön kazanç ')+draft.preset.preamp+t(' dB.',' dB olmalı.'),
      auto:t('Filters match. Turn Auto off and check the preamp.','Filtreler eşleşti. Auto’yu kapatıp ön kazancı kontrol et.'),
      off:t('The selected curve matches. Turn HP-EQ on.','Seçili eğri eşleşti. HP-EQ’yu aç.'),
      bypass:t('Check Bypass and use PCM up to 192 kHz.','Bypass’ı kontrol et. En fazla 192 kHz PCM kullan.'),
      unknown:t('The X8 did not report enough to verify this EQ.','X8 bu EQ’yu doğrulamak için yeterli veri göndermedi.'),
      match:t('X8 settings match. HP-EQ is on.','X8 ayarları eşleşti. HP-EQ açık.')
    };
    sheet.dataset.result=key;
    say('setupResult',info[key]);
    $('setupCheck').disabled=reading||v.eqLoading||!v.live;
    $('setupOpen').disabled=['offline','route','reading'].includes(key)||v.state?.output!==output();
    $('setupOpen').hidden=key==='match';
    $('setupSteps').hidden=key==='match';
    $('setupCheck').querySelector('span').textContent=t('Check again','Tekrar kontrol et');
  }
  function check(){
    const v=ui.view();
    if(!draft||!current(v)||document.hidden||!v.live||reading)return;
    seenBank=seenState=false;reading=true;
    ui.refresh();ui.eq(true);update(v,'check');
  }
  function transfer(e){
    if(!e.isTrusted||!draft||!sheet.open||$('setupOpen').disabled||$('setupOpen').hidden)return;
    const v=ui.view();
    if(!current(v)||v.state.output!==output()||['offline','route','reading','match'].includes(result(v))){
      update(v,'check');return;
    }
    const bridge=window.X8;
    let ok=false;
    try{ok=bridge?.copyDesign(draft.batch)===true;}catch(_){}
    $('setupHint').hidden=false;
    if(!ok){
      say('setupHint',t('Copy failed. Close this guide and copy the Batch Edit text manually.',
        'Kopyalanamadı. Rehberi kapatıp Batch Edit metnini elle kopyala.'));
      return;
    }
    copied=true;seenBank=seenState=false;
    say('setupHint',t('Copied with preamp. Return here after saving.','Ön kazançla kopyalandı. Kaydettikten sonra buraya dön.'));
    update(v,'copy');
    try{bridge.openEqEditor(output());}
    catch(_){say('setupHint',t('Copied. Open Luxsin’s editor to paste.','Kopyalandı. Yapıştırmak için Luxsin’i aç.'));}
  }
  function open(value,done){
    const v=ui.view();
    if(draft||!value||!v.connected||v.demo||!v.state||$('studio').hidden||document.hidden)return;
    returnToModes=done;connection=v;draft=value;copied=reading=seenState=seenBank=false;
    sheet.lang=window.X8Locale.get();
    const strength=[null,t('Gentle','Hafif'),t('Standard','Standart'),t('Strong','Güçlü')][draft.intensity];
    const route=output()===0?'XLR':t('Headphones','Kulaklık');
    sheet.innerHTML='<div class="row"><h2 id="setupTitle">'+t('Set up on X8','X8’de kur')+'</h2><button id="setupClose">'+t('Done','Bitti')+'</button></div>'+
      '<section class="setupSummary"><div>'+icon(output()===0?'spk':'hp')+'<h3 id="setupName"></h3></div>'+
      '<div><span>'+route+'</span><span>'+strength+'</span><span>'+draft.preset.preamp+' dB</span></div></section>'+
      '<ol id="setupSteps"><li>'+t('In HP-EQ, create a new blank preset.','HP-EQ’da yeni, boş bir profil oluştur.')+'</li>'+
      '<li>'+t('Paste into Batch Edit. Leave Auto off. The preamp is included.','Batch Edit’e yapıştır. Auto kapalı kalsın. Ön kazanç dahil.')+'</li>'+
      '<li>'+t('Save and select it. Turn HP-EQ on and Bypass off. Return here to verify.','Kaydet ve seç. HP-EQ açık, Bypass kapalı olsun. Kontrol için buraya dön.')+'</li></ol>'+
      '<div id="setupFeedback"><p role="status" id="setupResult"></p></div>'+
      '<button class="primary" id="setupOpen">'+icon('layers')+t('Copy & open Luxsin','Kopyala ve Luxsin’i aç')+'</button>'+
      '<p id="setupHint" hidden></p><button id="setupCheck">'+icon('refresh')+'<span></span></button>';
    say('setupName',draft.preset.name);
    $('setupClose').onclick=close;
    $('setupOpen').onclick=transfer;
    $('setupCheck').onclick=e=>{if(e.isTrusted)check();};
    sheet.oncancel=e=>{e.preventDefault();close();};
    sheet.showModal();
    timer=setInterval(()=>update(ui.view(),'time'),1000);
    update(v,'open');
    if(v.live)check();else ui.eq(true);
  }
  return {open,close,update};
};
