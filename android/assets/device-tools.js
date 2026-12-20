'use strict';
// On-demand checks are separate from the read-only connection report.
// No MAC, media strings or downloaded bytes enter the panel or the clipboard.
window.X8DeviceTools=function({$,ui,esc}){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const {svg,button:action}=window.X8Icons;
  const panel=document.createElement('dialog');
  panel.id='deviceTools';
  panel.setAttribute('aria-labelledby','deviceToolsHeading');
  panel.setAttribute('translate','no');
  document.body.append(panel);
  let owner=null,review=null,last=null,collecting=false;
  const element=key=>$(key);
  function close(){
    if(!panel.open)return false;
    panel.close();ui.clearUtility();
    owner=review=last=null;collecting=false;
    panel.replaceChildren();
    $('openDeviceTools')?.focus({preventScroll:true});
    return true;
  }
  panel.oncancel=e=>{e.preventDefault();close();};
  function button(v){
    return '<button id="openDeviceTools" translate="no" aria-haspopup="dialog">'+
      action('system',t('Tools','Araçlar'))+'</button>';
  }
  const fileOK=s=>/^[a-zA-Z0-9][a-zA-Z0-9_. -]{0,95}$/.test(s)&&!s.includes('..')&&!/[. ]$/.test(s);
  const sections={identity:'identityResult',public:'publicResult',increment:'counterResult'};
  function extras(a){
    const items=[];
    const row=(glyph,label,n,format=String)=>{
      if(Number.isInteger(n))items.push('<div class="readout">'+action(glyph,label)+'<b>'+esc(format(n))+'</b></div>');
    };
    const flag=n=>n?t('On','Açık'):t('Off','Kapalı');
    row('guard',t('Headphone ceiling','Kulaklık üst sınırı'),a.hpMaxVolume,n=>200-10*n+' / 200');
    row('headphones',t('Headphone startup','Kulaklık başlangıcı'),a.hpStartupVolume,
      n=>n?'−'+(15+5*n)+' dB':t('Default','Varsayılan'));
    row('hearing',t('Hearing compensation','İşitme telafisi'),a.hearing_enable,flag);
    row('layers',t('Hearing profile index','İşitme profili numarası'),a.hearing_select);
    row('crossfeed','Crossfeed · Hz',a.crossfeed_custom_fc);
    row('gain','Crossfeed · dB',a.crossfeed_custom_gain,n=>(n/10).toFixed(1).replace('.',t('.',',')));
    row('scene',t('Scene','Sahne'),a.scene_enable,flag);
    row('counter',t('Scene index','Sahne numarası'),a.scene_value);
    row('meter',t('VU styles','VU stilleri'),a.vu_count);
    return items.join('');
  }
  function clearReview(){
    review=null;
    $('counterReview').hidden=true;
    $('tryCounter').hidden=false;
  }
  function update(v,kind){
    if(!panel.open)return;
    if(owner!==v||!v.state){close();return;}
    const a=v.state;
    const available=ui.availableForDetails()&&typeof window.X8?.deviceTool==='function';
    const current=review&&available&&review.version===a.version&&review.counter===a.msgCount&&
      Date.now()>=review.at&&Date.now()-review.at<15000;
    if(review&&(!current||kind==='pause')){
      clearReview();$('counterResult').textContent=t('Review again after refresh.','Yenilendikten sonra tekrar incele.');
    }
    $('verifyIdentity').disabled=!available;
    $('accessX8Web').disabled=!available||typeof window.X8?.openEqEditor!=='function'||!Number.isInteger(a.output);
    $('getDeviceFile').disabled=!available||collecting||!fileOK($('deviceFilename').value);
    $('deviceFilename').disabled=!!v.utility?.waiting||collecting;
    $('tryCounter').disabled=!available||!Number.isInteger(a.msgCount);
    $('deviceCounter').textContent=Number.isInteger(a.msgCount)?String(a.msgCount):'—';
    if(a!==last?.state)$('deviceOptional').innerHTML=extras(a);
    $('deviceTelemetry').hidden=!(v.demo||v.live)||!$('deviceOptional').childElementCount;
    const result=v.utility;
    if(result&&last?.result!==result){
      const el=element(sections[result.task]);
      if(result.waiting)el.textContent=t('Checking…','Kontrol ediliyor…');
      else if(!result.ok){
        el.textContent=result.task==='increment'?
          t('Not verified. Check the current counter.','Doğrulanamadı. Güncel sayacı kontrol et.'):
          result.task==='public'?t('Download failed. Check the filename and size.','İndirme başarısız. Adı ve boyutu kontrol et.'):
          t('The X8 did not provide a comparable ID.','X8 karşılaştırılabilir bir kimlik döndürmedi.');
      }else if(result.task==='identity'&&result.result===true){
        el.textContent=t('The two device IDs match.','İki cihaz kimliği eşleşiyor.');
      }else if(result.task==='public'&&Number.isInteger(result.result)){
        collecting=true;$('deviceFilename').disabled=$('getDeviceFile').disabled=true;
        el.textContent=t('Choose where to save the file.','Dosyanın kaydedileceği yeri seç.');
      }else if(result.task==='increment'){
        const {before,after}=result.result||{};
        el.textContent=Number.isInteger(before)&&Number.isInteger(after)?before+' → '+after+
          (before===after?t(' · No change observed',' · Değişiklik gözlenmedi'):''):'—';
      }
    }
    last={state:a,result};
  }
  window.x8DownloadResult=(ok,reason)=>{
    if(!panel.open||!collecting)return;
    collecting=false;
    $('publicResult').textContent=ok?t('File saved.','Dosya kaydedildi.'):
      reason==='cancel'?t('Save canceled.','Kayıt iptal edildi.'):t('Couldn’t save the file.','Dosya kaydedilemedi.');
    update(owner);
  };
  function open(){
    owner=ui.view();if(!owner.state||panel.open)return;
    panel.lang=window.X8Locale.get();
    const done=t('Done','Bitti');
    panel.innerHTML='<div class="toolHead">'+svg('device')+'<h2 id="deviceToolsHeading">'+
      t('Device tools','Cihaz araçları')+'</h2><button id="closeDeviceTools" aria-label="'+done+'" title="'+done+'">'+svg('close')+'</button></div>'+
      '<article><div class="row"><h3>Luxsin X8</h3><small>'+esc(owner.demo?t('Demo','Demo'):'ID '+owner.state.version)+'</small></div>'+
      '<div class="deviceActions"><button id="verifyIdentity">'+action('identity',t('Check identity','Kimliği kontrol et'))+'</button>'+
      '<button id="accessX8Web" class="toolWeb">'+action('external',t('Open Luxsin','Luxsin’i aç'))+'</button></div>'+
      '<span id="identityResult" role="status"></span>'+
      '<p>'+t('The X8 may forward your local IP to Luxsin’s web app.',
        'X8, yerel IP adresini Luxsin web uygulamasına iletebilir.')+'</p></article>'+
      '<article id="deviceTelemetry"><h3>'+action('monitor',t('Firmware readings','Yazılım değerleri'))+'</h3><div id="deviceOptional"></div></article>'+
      '<article><div class="row"><h3>'+action('file',t('X8 public file','X8 paylaşılan dosyası'))+'</h3><small>≤ 8 MiB</small></div>'+
      '<input id="deviceFilename" type="text" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="96" aria-label="'+
      t('Filename','Dosya adı')+'" placeholder="'+t('Filename including extension','Uzantısıyla dosya adı')+'">'+
      '<button id="getDeviceFile">'+action('download',t('Download file','Dosyayı indir'))+'</button><span role="status" id="publicResult"></span></article>'+
      '<article><div class="row"><h3>'+action('counter',t('Change counter','Değişiklik sayacı'))+'</h3><b id="deviceCounter"></b></div>'+
      '<p>'+t('Send one test notification to other controllers. This increments the X8 counter and may trigger a refresh.',
        'Diğer kontrol uygulamalarına bir test bildirimi gönder. X8 sayacı artar ve uygulamalar yenilenebilir.')+'</p>'+
      '<button id="tryCounter">'+action('bell',t('Review test','Testi incele'))+'</button><div id="counterReview" hidden><p id="counterBefore"></p>'+
      '<div class="reviewLine"><button id="cancelCounter">'+action('close',t('Cancel','Vazgeç'))+'</button><button id="confirmCounter">'+
      action('check',t('Send once','Bir kez gönder'))+'</button></div></div><span id="counterResult" role="status"></span></article>';
    panel.showModal();panel.scrollTop=0;
    $('deviceFilename').oninput=()=>{$('publicResult').textContent='';update(owner);};
    update(owner);
  }
  $('events').addEventListener('click',e=>{
    if(e.isTrusted&&e.target.closest('#openDeviceTools')&&!panel.open)open();
  });
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!e.isTrusted||!b||!panel.open||owner!==ui.view())return;
    if(b.id==='closeDeviceTools'){close();return;}
    update(owner);
    if(b.disabled||b.closest('[hidden]')||!ui.availableForDetails())return;
    const a=owner.state;
    if(b.id==='cancelCounter'){clearReview();return;}
    if(b.id==='tryCounter'){
      review={counter:a.msgCount,version:a.version,at:Date.now()};
      $('counterResult').textContent='';
      $('counterBefore').textContent=t('Current value ','Güncel değer ')+a.msgCount;
      $('counterReview').hidden=false;$('tryCounter').hidden=true;
      $('confirmCounter').focus();return;
    }
    const approve=!!review;clearReview();
    if(b.id==='verifyIdentity')ui.deviceTool('identity');
    if(b.id==='getDeviceFile'&&fileOK($('deviceFilename').value))ui.deviceTool('public',$('deviceFilename').value);
    if(b.id==='accessX8Web')window.X8.openEqEditor(a.output);
    if(b.id==='confirmCounter'&&approve)ui.deviceTool('increment','',true);
  };
  return {button,update,close};
};
