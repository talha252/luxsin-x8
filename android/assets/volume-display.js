'use strict';
// Presentation only. The verified index remains the slider coordinate and the
// only input to the X8 volume controller, regardless of the active dial units.
window.X8VolumeDisplay=function({$,icon,ui,setup,remember,reuse,forget}){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const host=$('unitsPanel'), choices=['auto','percent','index'];
  let unit='auto',last=null;
  try{
    const pref=window.X8?.getDialUnit?.();
    if(choices.includes(pref))unit=pref;
  }catch(_){}
  function write(node,value){
    if(node.textContent!==value)node.textContent=value;
  }
  function notice(ok){
    write($('unitNotice'),ok?'':t('Couldn’t save on this phone.','Bu telefona kaydedilemedi.'));
  }
  function init(){
    host.lang=window.X8Locale.get();
    const option=(id,name,caption)=>'<button data-unit="'+id+'" aria-pressed="false">'+
      '<i aria-hidden="true"></i><span><b>'+name+'</b><em>'+caption+'</em></span><strong></strong></button>';
    host.innerHTML='<div class="unitsHead">'+icon('dial')+'<h2>'+t('Volume dial','Ses düğmesi')+'</h2></div>'+
      '<div class="unitChoices" role="group" aria-label="'+t('Dial units','Ses birimi')+'">'+
      option('auto',t('Auto · dB SPL','Otomatik · dB SPL'),t('Estimate at your seat, otherwise %','Koltukta tahmini seviye, yoksa %'))+
      option('percent',t('Percentage','Yüzde'),t('Share of the X8 scale','X8 ayarının yüzdesi'))+
      option('index',t('X8 index','X8 kademesi'),t('Original scale · 0–200','Orijinal ölçek · 0–200'))+'</div>'+
      '<div class="panel unitsLink"><div class="unitsHead">'+icon('spk')+'<h3 id="unitRoute"></h3><span class="chip" id="unitMatch"></span></div>'+
      '<p id="unitReason"></p><p id="unitLimit" hidden>'+t('Full-scale peaks may overload the LYD input.','Tam düzeydeki tepeler LYD girişini aşabilir.')+'</p>'+
      '<button id="unitSetup">'+icon('mix')+'<span></span>'+icon('next')+'</button>'+
      '<div id="unitMemory"><button id="unitReuse">'+t('Same setup · Reuse','Aynı kurulum · Kullan')+'</button>'+
      '<button id="unitRemember">'+t('Save speaker setup','Hoparlör ayarını kaydet')+'</button>'+
      '<button id="unitForget">'+t('Forget saved setup','Kaydı sil')+'</button></div></div>'+
      '<p id="unitNotice" role="status"></p><p class="unitNote">'+
      t('Changing units leaves the volume alone. SPL is a prediction.','Birim değişince ses ayarı aynı kalır. SPL tahminidir.')+'</p>';
    for(const b of host.querySelectorAll('[data-unit]')){
      b.onclick=()=>{
        const next=b.dataset.unit;
        if(!choices.includes(next))return;
        unit=next;
        try{notice(window.X8?.setDialUnit?.(next)===true);}catch(_){notice(false);}
        render(ui.view(),last);
      };
    }
    $('unitSetup').onclick=setup;
    $('unitReuse').onclick=()=>notice(reuse());
    $('unitRemember').onclick=()=>notice(remember());
    $('unitForget').onclick=()=>notice(forget());
  }
  function render(v,info){
    last=info;
    const n=v.state?.volume,valid=Number.isInteger(n)&&n>=0&&n<=200;
    const stale=!v.demo&&!v.live,tr=window.X8Locale.get()==='tr';
    const local=value=>tr?String(value).replace('.',','):String(value);
    const percent=valid?(tr?'%':'')+local(n/2)+(tr?'':'%'):'—';
    const index=valid?String(n):'—';
    const spl=valid&&!stale&&info.estimate?local(info.estimate):'';
    const mode=unit==='index'?'index':unit==='auto'&&spl?'spl':'percent';
    const knob=$('volumeDial');
    if(knob){
      const value=mode==='spl'?spl:mode==='index'?index:percent;
      const heading=stale?t('LAST KNOWN','SON DEĞER'):mode==='spl'?t('ESTIMATE','TAHMİN'):t('VOLUME','SES');
      const caption=mode==='spl'?'dB SPL':mode==='index'?t('X8 index','X8 kademesi'):t('X8 setting','X8 ayarı');
      const face=knob.querySelector('.dialFace');
      write(face.querySelector('small'),heading);
      write(face.querySelector('strong'),value);
      write(face.querySelector('span'),caption);
      if(face.dataset.unit!==mode)face.dataset.unit=mode;
      const width=String(Math.min(6,value.length));
      if(face.dataset.length!==width)face.dataset.length=width;
      const label=valid?heading+' · '+value+' · '+caption:t('Unknown','Bilinmiyor');
      if(knob.getAttribute('aria-valuetext')!==label)knob.setAttribute('aria-valuetext',label);
    }
    if(host.hidden||$('tools').hidden)return;
    if(host.lang!==window.X8Locale.get())init();
    const outputs=['XLR','RCA'],route=v.state?.output;
    const phone=route===2, speaker=route===0||route===1;
    const show=valid&&!stale;
    const values={auto:spl?'≈ '+spl:percent,percent,index};
    for(const b of host.querySelectorAll('[data-unit]')){
      b.setAttribute('aria-pressed',String(b.dataset.unit===unit));
      write(b.querySelector('strong'),show?values[b.dataset.unit]:'—');
    }
    write($('unitRoute'),phone?t('Headphones','Kulaklık'):speaker?'LYD 5 · '+outputs[route]:'LYD 5');
    const status=$('unitMatch');
    status.classList.toggle('ok',!!spl);
    write(status,spl?'≈ '+spl+' dB SPL':!info.live?t('Manual','Manuel'):info.matches+' / 2');
    const message=spl?info.source+t(' · Updates with confirmed volume.',' · Doğrulanan ses düzeyini izler.'):
      v.demo?t('Demo uses a sample setting. Connect the X8 to match your speakers.','Demoda örnek ayar kullanılır. Hoparlörü eşleştirmek için X8’e bağlan.'):
      phone?t('T5 estimates need power or voltage per ear. Auto shows the X8 percentage.','T5 tahmini için kulak başına güç veya gerilim gerekir. Otomatik mod yüzdeyi gösterir.'):
      !info.live?t('Connect a live XLR or RCA output to link the dial.','Eşleştirmek için canlı XLR veya RCA çıkışına bağlan.'):
      info.reuse?t('Confirm the same X8, speaker switches, distance and music settings to reuse your saved estimate.','Kayıtlı tahmini kullanmak için X8, hoparlör anahtarları, mesafe ve müzik ayarları aynı olmalı.'):
      info.changed?t('The output or processing changed. Check your setup.','Çıkış veya ses işleme değişti. Ayarları kontrol et.'):
      info.matches===2?(info.matched?t('Check the speaker model and level inputs.','Hoparlör modelini ve değerleri kontrol et.'):
        t('Outside the two matched levels. The estimate will return in range.','Eşleşen iki seviyenin dışında. Aralığa dönünce tahmin görünür.')):
      info.matches===1?t('Match one more X8 display reading at a different everyday volume.','Farklı bir normal ses seviyesinde bir X8 ekran değerini daha eşleştir.'):
      t('Match two X8 display readings at your usual listening levels. Keep passthrough off.','Normal dinleme aralığında iki X8 ekran değerini eşleştir. Doğrudan geçiş kapalı olmalı.');
    write($('unitReason'),message);
    $('unitLimit').hidden=!info.headroom;
    write($('unitSetup').querySelector('span'),info.live&&!spl&&info.matches<2?
      t('Match X8 levels','X8 seviyelerini eşleştir'):t('Listening level','Dinleme seviyesi'));
    $('unitReuse').hidden=!info.reuse;
    $('unitRemember').hidden=!info.remember;
    $('unitForget').hidden=!info.stored;
    $('unitMemory').hidden=!info.stored&&!info.remember;
  }
  return {render};
};
