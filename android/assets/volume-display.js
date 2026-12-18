'use strict';
// Presentation only. The verified index remains the slider coordinate and the
// only input to the X8 volume controller, regardless of the active dial units.
// The lock screen can read only the mark supplied for its route. Neither it nor
// the dashboard can use a mark to issue a volume command.
window.X8RelativeVolume=function(bridge){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const index=n=>Number.isInteger(n)&&n>=0&&n<=200;
  const key=a=>[a.version,a.input,a.output,a.dacGain??'-',a.dacVolumeDirect??'-'].join('/');
  const routes=new Map();
  function fresh(v){
    const a=v.state,now=Date.now();
    return v.connected&&!v.demo&&v.live&&a?.device==='Luxsin-X8'&&index(a.volume)&&
      Number.isInteger(a.input)&&Number.isInteger(a.output)&&Number.isInteger(a.version)&&
      now>=v.checked&&now-v.checked<4500&&now>=v.observed&&now-v.observed<30000;
  }
  const fixed=v=>v.state?.output!==2&&v.state?.dacVolumeDirect>0;
  function reference(v){
    if(!index(v.state?.volume)||fixed(v)||(!v.demo&&!fresh(v)))return null;
    const route=key(v.state);
    if(!routes.has(route)){
      let usual=-1;
      try{if(!v.demo)usual=bridge?.getUsual?.(route);}catch(_){}
      routes.set(route,{start:v.state.volume,usual:index(usual)?usual:null});
    }
    return routes.get(route);
  }
  function canMark(v){
    return fresh(v)&&!fixed(v)&&!document.hidden&&!v.diagnostic?.running&&
      v.volumeAction!=='sending'&&v.peqAction!=='sending'&&v.peqAction!=='verifying'&&
      typeof bridge?.setUsual==='function';
  }
  function save(v,clear){
    if(!canMark(v))return false;
    const ref=reference(v),n=clear?-1:v.state.volume;
    if(!ref)return false;
    try{
      if(bridge.setUsual(key(v.state),n)!==true)return false;
      ref.usual=clear?null:n;
      return true;
    }catch(_){return false;}
  }
  function render(knob,v,visible){
    const ref=reference(v),marked=ref?.usual!=null;
    if(knob){
      knob.toggleAttribute('data-usual',marked);
      if(marked)knob.style.setProperty('--usual-angle',(ref.usual*1.35-135)+'deg');
      else knob.style.removeProperty('--usual-angle');
    }
    const delta=ref?v.state.volume-(ref.usual??ref.start):null;
    const bypass=fixed(v)&&fresh(v);
    const value=bypass?t('Fixed','Sabit'):!ref?'—':delta<0?t('Softer','Düşük'):delta>0?t('Louder','Yüksek'):
      marked?t('Usual','Normal'):t('Start','Başlangıç');
    const caption=bypass?t('passthrough','doğrudan'):!ref?t('X8 setting','X8 ayarı'):delta?
      (marked?t('vs usual','normale göre'):t('vs start','ilk ayara göre')):
      (marked?t('saved level','kayıtlı ayar'):t('this session','bu oturum'));
    if(visible&&knob){
      const face=knob.querySelector('.dialFace');
      const heading=v.state&&!v.demo&&!v.live?t('LAST KNOWN','SON DEĞER'):t('VOLUME','SES');
      const label=ref||bypass?heading+' · '+value+' · '+caption:t('Unknown','Bilinmiyor');
      if(face.dataset.unit!=='relative'||knob.getAttribute('aria-valuetext')!==label||
          face.querySelector('small').textContent!==heading||face.querySelector('strong').textContent!==value||
          face.querySelector('span').textContent!==caption){
        face.dataset.unit='relative';face.dataset.length=String(value.length);
        face.querySelector('small').textContent=heading;
        face.querySelector('strong').textContent=value;
        face.querySelector('span').textContent=caption;
        knob.setAttribute('aria-valuetext',label);
      }
    }
    return {value,marked,bypass,here:marked&&delta===0};
  }
  return {render,save,canMark};
};
window.X8VolumeDisplay=function({$,icon,ui,setup,remember,reuse,forget}){
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const host=$('unitsPanel'), choices=['auto','percent','index'];
  let unit='auto',last=null,session=null,relative;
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
      option('auto',t('Auto','Otomatik'),t('Estimated or relative level','Tahmini veya göreli ses'))+
      option('percent',t('Percentage','Yüzde'),t('Share of the X8 scale','X8 ayarının yüzdesi'))+
      option('index',t('X8 index','X8 kademesi'),t('Original scale · 0–200','Orijinal ölçek · 0–200'))+
      '<div id="usualRow"><button id="markUsual"></button><button id="clearUsual">'+t('Clear','Sil')+'</button></div></div>'+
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
    for(const id of ['markUsual','clearUsual'])$(id).onclick=e=>{
      const v=ui.view();
      if(!e.isTrusted||v!==session||host.hidden||$('tools').hidden||!relative.canMark(v))return;
      notice(relative.save(v,id==='clearUsual'));
      render(v,last);
    };
    $('unitSetup').onclick=setup;
    $('unitReuse').onclick=()=>notice(reuse());
    $('unitRemember').onclick=()=>notice(remember());
    $('unitForget').onclick=()=>notice(forget());
  }
  function render(v,info){
    last=info;
    if(session!==v){session=v;relative=window.X8RelativeVolume(window.X8);}
    const n=v.state?.volume,valid=Number.isInteger(n)&&n>=0&&n<=200;
    const stale=!v.demo&&!v.live,tr=window.X8Locale.get()==='tr';
    const local=value=>tr?String(value).replace('.',','):String(value);
    const percent=valid?(tr?'%':'')+local(n/2)+(tr?'':'%'):'—';
    const index=valid?String(n):'—';
    const spl=valid&&!stale&&info.estimate?local(info.estimate):'';
    const mode=unit==='auto'?(spl?'spl':'relative'):unit;
    const knob=$('volumeDial');
    const ref=relative.render(knob,v,mode==='relative');
    if(knob&&mode!=='relative'){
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
    const values={auto:spl?'≈ '+spl:ref.value,percent,index};
    const canMark=relative.canMark(v);
    $('usualRow').hidden=v.demo||!v.state||typeof window.X8?.setUsual!=='function';
    $('markUsual').disabled=!canMark||ref.here;
    $('clearUsual').hidden=!ref.marked;
    $('clearUsual').disabled=!canMark;
    write($('markUsual'),ref.here?t('Usual level saved','Normal seviye kayıtlı'):
      ref.marked?t('Move mark here','İşareti buraya taşı'):t('Mark usual','Normal olarak işaretle'));
    for(const b of host.querySelectorAll('[data-unit]')){
      b.setAttribute('aria-pressed',String(b.dataset.unit===unit));
      write(b.querySelector('strong'),show?values[b.dataset.unit]:'—');
    }
    write($('unitRoute'),phone?t('Headphones','Kulaklık'):speaker?'LYD 5 · '+outputs[route]:'LYD 5');
    const status=$('unitMatch');
    status.classList.toggle('ok',!!spl);
    write(status,spl?'≈ '+spl+' dB SPL':info.scale?t('Linked','Bağlı'):
      !info.live?t('Manual','Manuel'):info.matches?info.matches+' / 2':t('Set up','Kurulum'));
    const message=spl?info.source+t(' · Updates with confirmed volume.',' · Doğrulanan ses düzeyini izler.'):
      v.demo?t('Demo uses a sample setting. Connect the X8 to match your speakers.','Demoda örnek ayar kullanılır. Hoparlörü eşleştirmek için X8’e bağlan.'):
      ref.bypass?t('Passthrough fixes the speaker level. Turn it off on the X8 to use the dial.', 'Doğrudan geçişte ses seviyesi sabittir. Düğmeyi kullanmak için X8’de doğrudan geçişi kapat.'):
      phone?t('T5 estimates need power or voltage per ear. Auto compares the X8 setting with your mark or start.','T5 tahmini için kulak başına güç veya gerilim gerekir. Otomatik mod ses ayarını işaretle veya ilk değerle karşılaştırır.'):
      info.scale?t('Scale linked. Check the speaker and music settings.','Ölçek bağlı. Hoparlör ve müzik ayarlarını kontrol et.'):
      !info.live?t('Connect a live XLR or RCA output to link the dial.','Eşleştirmek için canlı XLR veya RCA çıkışına bağlan.'):
      info.reuse?t('Confirm the same X8, speaker switches, distance and music settings to reuse your saved estimate.','Kayıtlı tahmini kullanmak için X8, hoparlör anahtarları, mesafe ve müzik ayarları aynı olmalı.'):
      info.changed?t('The output or processing changed. Check your setup.','Çıkış veya ses işleme değişti. Ayarları kontrol et.'):
      info.matches===2?(info.matched?t('Check the speaker model and level inputs.','Hoparlör modelini ve değerleri kontrol et.'):
        t('Outside the two matched levels. The estimate will return in range.','Eşleşen iki seviyenin dışında. Aralığa dönünce tahmin görünür.')):
      info.matches===1?t('Match one more X8 display reading at a different everyday volume.','Farklı bir normal ses seviyesinde bir X8 ekran değerini daha eşleştir.'):
      info.canScale?t('Check the X8 display once to estimate the level at your seat.','Dinleme seviyeni tahmin etmek için X8 ekranını bir kez kontrol et.'):
      t('Match two X8 display readings at your usual listening levels. Keep passthrough off.','Normal dinleme aralığında iki X8 ekran değerini eşleştir. Doğrudan geçiş kapalı olmalı.');
    write($('unitReason'),message);
    $('unitLimit').hidden=!info.headroom;
    write($('unitSetup').querySelector('span'),info.canScale&&!info.scale&&!info.matches?
      t('Check X8 display','X8 ekranını kontrol et'):info.live&&!info.scale&&!spl&&info.matches<2?
      t('Match X8 levels','X8 seviyelerini eşleştir'):t('Listening level','Dinleme seviyesi'));
    $('unitReuse').hidden=!info.reuse;
    $('unitRemember').hidden=!info.remember;
    $('unitForget').hidden=!info.stored;
    $('unitMemory').hidden=!info.stored&&!info.remember;
  }
  return {render};
};
