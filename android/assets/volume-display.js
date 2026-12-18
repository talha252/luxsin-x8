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
  function render(knob,v,info,unit='auto',legacy=''){
    const ref=reference(v),marked=ref?.usual!=null;
    const delta=ref?v.state.volume-(ref.usual??ref.start):null;
    const bypass=fixed(v)&&fresh(v);
    const value=bypass?t('Fixed','Sabit'):!ref?'—':delta<0?t('Softer','Düşük'):delta>0?t('Louder','Yüksek'):
      marked?t('Usual','Normal'):t('Start','Başlangıç');
    const comparison=bypass?t('passthrough','doğrudan'):!ref?t('X8 setting','X8 ayarı'):delta?
      (marked?t('vs usual','normale göre'):t('vs start','ilk ayara göre')):
      (marked?t('saved level','kayıtlı ayar'):t('this session','bu oturum'));
    const db=window.X8Db.read(v,info);
    if(knob){
      knob.toggleAttribute('data-usual',marked);
      if(marked)knob.style.setProperty('--usual-angle',(window.X8Db.fraction(ref.usual)*270-135)+'deg');
      else knob.style.removeProperty('--usual-angle');
      // The locked screen and Overview share the same typography and scale.
      // Explicit legacy units never conceal a fixed or unknown output.
      const mode=unit==='auto'||fixed(v)||!index(v.state?.volume)?'db':unit;
      const heading=mode==='db'?db.heading:!v.live&&!v.demo?t('LAST KNOWN','SON DEĞER'):t('VOLUME','SES');
      const number=mode==='db'?db.number:legacy;
      const suffix=mode==='db'&&db.showDb;
      const caption=mode==='db'?db.caption:mode==='index'?t('X8 index','X8 kademesi'):t('X8 setting','X8 ayarı');
      const label=[heading,number+(suffix?' dB':''),caption].filter(Boolean).join(' · ');
      const face=knob.querySelector('.dialFace');
      if(face.dataset.unit!==mode||knob.getAttribute('aria-valuetext')!==label){
        face.dataset.unit=mode;face.dataset.length=String(Math.min(6,number.length));
        face.toggleAttribute('data-db',suffix);
        face.toggleAttribute('data-estimate',caption.includes('SPL'));
        face.toggleAttribute('data-long',caption.length>12);
        face.querySelector('small').textContent=heading;
        face.querySelector('strong').textContent=number;
        face.querySelector('span').textContent=caption;
        knob.setAttribute('aria-valuetext',label);
      }
    }
    return {value,comparison,db,marked,bypass,here:marked&&delta===0};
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
      option('auto','X8 dB','')+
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
      t('dB shows the X8 setting. SPL estimates depend on the recording and your setup.','dB, X8 ayarını gösterir. SPL tahmini kayda ve kuruluma bağlıdır.')+'</p>';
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
    const knob=$('volumeDial');
    const ref=relative.render(knob,v,info,unit,unit==='index'?index:percent);
    if(host.hidden||$('tools').hidden)return;
    if(host.lang!==window.X8Locale.get())init();
    const route=v.state?.output;
    const phone=route===2, speaker=route===0||route===1;
    const show=valid&&!stale;
    const auto=ref.db.number+(ref.db.showDb?' dB':'');
    const values={auto,percent,index};
    const spl=show&&speaker&&ref.db.showDb&&ref.db.caption.includes('SPL')?ref.db.caption:'';
    write(host.querySelector('button[data-unit=auto] em'),ref.value==='—'?
      t('X8 setting','X8 ayarı'):ref.value+' · '+ref.comparison);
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
    write($('unitRoute'),phone?'T5':route===0?'LYD 5 · XLR':route===1?(info.matched?'LYD 5 · RCA':'RCA'):'X8');
    const status=$('unitMatch');
    status.classList.toggle('ok',!!spl);
    write(status,spl||(info.scale?t('Linked','Bağlı'):
      !info.live?t('Manual','Manuel'):info.matches?info.matches+' / 2':t('Set up','Kurulum')));
    const message=spl&&info.estimate?info.source+t(' · Updates with confirmed volume.',' · Doğrulanan ses düzeyini izler.'):
      v.demo?t('Demo uses a sample setting. Connect the X8 to match your speakers.','Demoda örnek ayar kullanılır. Hoparlörü eşleştirmek için X8’e bağlan.'):
      ref.bypass?t('Passthrough fixes the speaker level. Turn it off on the X8 to use the dial.', 'Doğrudan geçişte ses seviyesi sabittir. Düğmeyi kullanmak için X8’de doğrudan geçişi kapat.'):
      phone?t('For a T5 estimate, enter the power or voltage per ear in Listening level.','T5 tahmini için Dinleme seviyesi ekranında kulak başına güç veya gerilim gir.'):
      info.scale?t('Scale linked. Check the speaker and music settings.','Ölçek bağlı. Hoparlör ve müzik ayarlarını kontrol et.'):
      !info.live?t('Connect a live XLR or RCA output to link the dial.','Eşleştirmek için canlı XLR veya RCA çıkışına bağlan.'):
      info.reuse?(spl?t('Assumed music level. ','Varsayılan müzik seviyesi. '):'')+
        t('Confirm the same X8, speaker switches, distance and music settings to reuse your saved estimate.','Kayıtlı tahmini kullanmak için X8, hoparlör anahtarları, mesafe ve müzik ayarları aynı olmalı.'):
      info.changed?t('The output or processing changed. Check your setup.','Çıkış veya ses işleme değişti. Ayarları kontrol et.'):
      info.matches===2?(info.matched?t('Check the speaker model and level inputs.','Hoparlör modelini ve değerleri kontrol et.'):
        t('Outside the two matched levels. The estimate will return in range.','Eşleşen iki seviyenin dışında. Aralığa dönünce tahmin görünür.')):
      info.matches===1?t('Match one more X8 display reading at a different everyday volume.','Farklı bir normal ses seviyesinde bir X8 ekran değerini daha eşleştir.'):
      spl?t('Assumed music level. Adjust distance and speaker settings in Listening level.','Varsayılan müzik seviyesi. Mesafeyi ve hoparlör ayarlarını Dinleme seviyesi ekranında düzenle.'):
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
