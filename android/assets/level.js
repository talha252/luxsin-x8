'use strict';
// All estimates are local. Nothing in this module can change the playback chain.
window.X8Level=function({$,ui,icon}){
  const M=window.X8LevelModel,root=$('levelTool');
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const value=id=>M.decimal($(id).value);
  const cut=id=>-Math.abs(value(id));
  const fmt=(num,d=1)=>Number.isFinite(num)?String(Number(num.toFixed(d))).replace('-','−'):'—';
  const range=r=>r.error?'—':fmt(r.lo,0)+(r.hi!==r.lo?'–'+fmt(r.hi,0):'');
  const modes=['settings','signal','seat'];
  const display=window.X8VolumeDisplay({$,icon,ui,setup,reuse,remember,forget});
  const DB=window.X8Db, memory=window.X8SeatMemory;
  let profile=DB.defaults,editProfile=false,activeOutput=null,bankRequest='',seatNotice='';
  let model='lyd5',mode='settings',port=0,gain=profile.switchDb,unit='mW',opener,container;
  let track=null,waiting=false,points=[],context='',typedAt=null,warning='';
  let seatRef=null,seatPress=null,seatAtVol=null,remeasure=false;
  let lastState,linked=false,scale=false,offer=null,pressed=null,epoch,session=null,autoPort=true;
  const button=(id,label)=>'<button type="button" id="'+id+'">'+label+'</button>';
  const input=(id,label,suffix,placeholder,initial='',negative=false)=>
    '<label class="levelField"><span>'+label+'</span><span class="levelInput">'+(negative?'− ':'')+
    '<input type="text" inputmode="decimal" maxlength="12" autocomplete="off" id="'+id+'" value="'+initial+
    '" placeholder="'+placeholder+'"><i>'+suffix+'</i></span></label>';
  function template(){
    root.innerHTML='<div class="levelWrap"><div class="levelTitle">'+icon('signal')+
      '<h2>'+t('Listening level','Dinleme seviyesi')+'</h2>'+button('levelClose',t('Done','Bitti'))+'</div>'+
      '<div class="levelGroup levelGear">'+button('levelLyd',icon('spk')+'LYD 5')+button('levelT5',icon('hp')+'T5 · '+t('3rd gen','3. nesil'))+'</div>'+
      '<div class="levelHero" role="status"><div class="levelData"><small id="levelMode"></small>'+
      '<div class="levelNumber"><strong id="levelValue">—</strong> <span>dB SPL</span></div>'+
      '<div id="levelSub"></div></div><img alt="" id="levelImage" src="lyd5.svg">'+
      '<div id="levelRuler" aria-hidden="true"><div class="levelBand"></div>'+
      [30,50,70,90,110].map(n=>'<span style="left:'+ (n-20)+'%">'+n+'</span>').join('')+'</div></div>'+
      '<div id="levelWarning" role="alert"></div>'+
      '<section id="levelSpeakers">'+
      '<div class="levelGroup levelMethods">'+['Settings','Voltage','At seat'].map((v,i)=>button('lv'+i,t(v,['Ayarlar','Gerilim','Koltukta'][i]))).join('')+'</div>'+
      '<div id="levelVolume" class="levelCard">'+
        '<div class="levelRow levelLabel"><label for="splDb">'+t('X8 display','X8 ekranı')+'</label><div id="linkHint"></div></div>'+
        '<div class="levelRow"><span class="levelInput">− <input id="splDb" type="text" inputmode="decimal" maxlength="12" autocomplete="off"><i>dB</i></span>'+
        '<div id="levelRoute" class="levelGroup">'+button('levelXlr','XLR')+button('levelRca','RCA')+'</div></div>'+
        '<details id="linkBox"><summary><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M10 14l4-4M8 11l-3 3a4 4 0 005.7 5.7l3-3M16 13l3-3a4 4 0 00-5.7-5.7l-3 3" stroke-linecap="round"/></svg><span>'+t('Follow the X8 volume','X8 sesini izle')+'</span></summary>'+
        '<button type="button" id="linkScale" hidden><span id="scalePrompt"></span><b>'+t('Yes, follow','Evet, izle')+'</b></button>'+
        '<p id="linkGuide"></p><div id="linkActions" class="levelRow">'+button('linkSave',t('Match this level','Seviyeyi eşleştir'))+button('linkReset',t('Clear','Temizle'))+'</div><p id="linkStatus"></p></details>'+
      '</div>'+
      '<div class="levelCard" id="levelSong"><div class="levelRow"><b>'+t('Music level','Müzik seviyesi')+'</b><span id="songSource"></span><output id="songReadout" for="songRms"></output></div>'+
      '<input type="range" id="songRms" min="-60" max="0" value="-18" step="0.5" aria-label="'+t('Music RMS relative to a full-scale sine','Tam ölçekli sinüse göre müzik RMS seviyesi')+'">'+
      button('trackPick',icon('signal')+t('Analyze file','Dosya incele'))+
      '<details><summary>'+t('Source & output','Kaynak ve çıkış')+'</summary><div class="levelRow">'+
       input('sourceTrim',t('Extra attenuation','Ek azaltma'),'dB','0','0',true)+input('lineRef',t('Line reference','Çıkış referansı'),'Vrms','4.2','4.2')+
       '</div><p>'+t('Use variable output with passthrough off. The default line voltage is a nominal full-scale reference. Adjust for your player and pre-out. The file reading excludes playback processing and normalization.','Doğrudan geçiş kapalı ve ses ayarlanabilir olmalı. Varsayılan gerilim nominal tam ölçek değeridir. Oynatıcıya ve ön çıkışa göre ayarla. Dosya ölçümü normalleştirme ve ses işlemesini içermez.')+'</p></details><p id="songNote" role="status"></p></div>'+
      '<div class="levelCard" id="voltsBox">'+input('lineMv',t('RMS per speaker','Hoparlör başına RMS'),'mV','100')+'</div>'+
      '<div class="levelCard" id="seatBox"><div class="levelRow">'+input('refDb',t('Reference X8','Referans X8'),'dB','35','',true)+
        input('seatDb',t('Seat reading','Koltuk ölçümü'),'dB SPL','65')+'</div>'+
        '<p id="seatHint" role="status"></p><div id="seatActions">'+
        button('seatCheck',t('Check EQ','EQ’yu kontrol et'))+button('seatUse',t('Use reading','Ölçümü kullan'))+
        button('seatClear',t('Clear reading','Ölçümü sil'))+'</div>'+
        '<label id="seatSaveLabel" hidden><input id="seatSave" type="checkbox">'+t('Remember on this phone','Bu telefonda hatırla')+'</label>'+
        button('seatForget',t('Forget saved reading','Kayıtlı ölçümü sil'))+'</div>'+
      '<div class="levelCard" id="levelRoom"><div class="levelRow"><b>'+t('Rear sensitivity','Arka hassasiyet')+'</b>'+button('gainUnknown',t('Unsure','Bilmiyorum'))+'</div>'+
        '<div class="levelGroup gainGroup">'+[-6,0,6].map((db,i)=>button('gain'+i,(db>0?'+':'')+fmt(db)+' dB<strong></strong>')).join('')+'</div>'+
        '<div class="levelRow distanceRow">'+icon('spk')+'<span class="seatPath"></span>'+icon('hp')+input('seatDist',t('Distance','Mesafe'),'m','3.5','3.5')+'</div></div>'+
      '</section><section id="levelPhones"><div class="levelCard"><div class="levelGroup">'+button('powerMode',t('Power','Güç'))+button('voltMode',t('Voltage','Gerilim'))+'</div>'+
      '<div id="hpMwBox">'+input('hpMw',t('Mean power per ear','Kulak başına ortalama güç'),'mW','0.01')+'</div>'+
      '<div id="hpMvBox">'+input('hpMv',t('RMS per ear','Kulak başına RMS'),'mV','18')+'</div><p>'+
      t('Use average power or RMS voltage for one channel. Peak readings and the volume index cannot replace these values.','Tek kanalın ortalama gücünü ya da RMS gerilimini gir. Tepe değeri ve ses kademesi bu verilerin yerine geçmez.')+'</p></div></section>'+
      '<div class="levelFooter"><p class="levelCaveat">'+t('Estimate only. Do not use for hearing exposure.','Tahminidir. Gürültü maruziyetini ölçmez.')+'</p>'+
      '<details class="levelDetails"><summary>'+t('How it works','Hesaplama')+'</summary><p id="levelMath"></p><p>'+t('Room, fit and processing affect SPL.','Oda, kulaklık oturuşu ve ses işleme sonucu etkiler.')+'</p></details></div></div>';
  }
  function select(id,on){$(id).setAttribute('aria-pressed',String(on));}
  let samePreset=M.presetWatch();
  function clearSeat(changed=false){
    seatRef=seatPress=seatAtVol=null;remeasure=changed;seatNotice='';
    if($('seatSave'))$('seatSave').checked=false;
    if($('refDb'))$('refDb').value=$('seatDb').value='';
  }
  function resetLink(){
    clearSeat();
    points=[];context='';typedAt=offer=pressed=null;linked=scale=false;warning='';
    samePreset=M.presetWatch();
  }
  function sameSetup(p){return !!p&&context===p.key&&!p.changed;}
  function readIndex(v,output=port){
    const a=v?.state,age=Date.now()-v.checked;
    if(!v.live||v.demo||!v.connected||!a||a.device!=='Luxsin-X8'||a.output!==output||![0,1].includes(output)||
       (a.dacVolumeDirect!==undefined&&a.dacVolumeDirect!==0)||
       !Number.isInteger(a.input)||!Number.isInteger(a.version)||!Number.isFinite(v.checked)||!Number.isFinite(v.observed)||Date.now()<v.observed||!Number.isInteger(a.volume)||a.volume<1||a.volume>200||age<0||age>=4500||
       Date.now()-v.observed>=30000||v.peqAction==='sending'||v.peqAction==='verifying'||v?.previewActive||v?.liveEqAction==='sending'||v.controlAction==='sending')return null;
    const signal=M.processingKey(a),key=v.ip+'|'+signal;
    return {index:a.volume,signal,key,changed:key===context&&!samePreset(v)};
  }
  // Confirm only the displayed value the user saw when the touch started.
  // A scale check is separate from a two-point match or a saved room reading.
  function canScale(v,p){
    return !!p&&v.state.dacVolumeDirect===0&&!linked&&!points.length&&M.scaleDb(p.index)!==null;
  }
  function follow(e){
    const v=ui.view(),p=readIndex(v);
    if(!e.isTrusted||root.hidden||!$('linkBox').open||$('linkScale').hidden||document.hidden||
       model!=='lyd5'||mode==='signal'||!canScale(v,p)||vBusy(v)||v.busy||waiting||
       offer!==p.key+':'+p.index||(e.detail&&pressed!==offer))return;
    clearSeat();context=p.key;scale=linked=true;typedAt=offer=pressed=null;warning='';
    $('linkBox').open=false;
    update();
  }
  function linkedDb(p){
    if(!linked||!sameSetup(p))return null;
    return scale?M.scaleDb(p.index):M.interpolate(points,p.index);
  }
  function match(){
    const p=readIndex(ui.view()),db=cut('splDb');
    if(vBusy(ui.view())||!p||!Number.isFinite(db)||db< -120||typedAt!==p.key+':'+p.index||linked)return;
    if(points.length&&!sameSetup(p))resetLink();
    context=p.key;
    const next=[...points.filter(x=>x.index!==p.index),{index:p.index,db}].sort((a,b)=>a.index-b.index);
    if(next.length===2&&M.interpolate(next,p.index)===null){
      warning=t('The higher index needs a higher dB reading.','Yüksek kademedeki dB değeri daha büyük olmalı.');
    }else{
      points=next;linked=points.length===2;typedAt=null;warning='';
      if(linked)clearSeat();
    }
    update();
  }
  function apply(){
    const hp=model==='t5';
    select('levelLyd',!hp);select('levelT5',hp);
    $('levelImage').src=hp?'t5.svg':'lyd5.svg';
    $('levelSpeakers').hidden=hp;$('levelPhones').hidden=!hp;
    modes.forEach((m,i)=>select('lv'+i,mode===m));
    $('levelSong').hidden=mode!=='settings';$('levelVolume').hidden=mode==='signal';
    $('levelSpeakers').classList.toggle('atSeat',mode==='seat');
    $('seatBox').hidden=mode!=='seat';$('voltsBox').hidden=mode!=='signal';
    select('levelXlr',port===0);select('levelRca',port===1);
    select('powerMode',unit==='mW');select('voltMode',unit==='mV');
    $('hpMwBox').hidden=unit!=='mW';$('hpMvBox').hidden=unit!=='mV';
    select('gainUnknown',gain===null);
    [-6,0,6].forEach((g,i)=>select('gain'+i,g===gain));
    $('levelMath').textContent=hp?
      t('T5 3rd gen · 100 dB SPL at 1 mW, nominal 32 Ω. Each tenfold increase in power adds 10 dB.','T5 3. nesil · 1 mW için 100 dB SPL, nominal 32 Ω. Güç on katına çıkınca 10 dB eklenir.'):
      mode==='seat'?t('Seat reading plus the change in displayed dB. Only valid for the same playback chain and passage.','Koltuk ölçümüne ekrandaki dB değişimi eklenir. Yalnızca aynı sistem ve müzik bölümü için geçerli.'):
      t('One LYD 5 gives 85 dB at 1 m for 100 mV at 0 dB sensitivity. We add 3 dB for equal, uncorrelated channels and subtract 6 dB per doubling of distance. Room reflections are excluded. Music RMS uses a full-scale sine as 0 dB.','Bir LYD 5, 0 dB hassasiyet ve 100 mV ile 1 m mesafede 85 dB verir. Eşit ve ilişkisiz iki kanal için 3 dB eklenir. Mesafe iki katına çıktığında yaklaşık 6 dB çıkarılır. Oda yansımaları hesaplanmaz. Müzik RMS referansı tam ölçekli sinüstür.');
    update();
  }
  const roomKey=v=>M.seatSetup(v.state,value('seatDist'),gain);
  // Check even when the dialog is closed or a different calculator is open.
  // A missing bank suspends the estimate. A confirmed change retires it.
  function checkSeat(v){
    if(seatAtVol!==null&&linkedDb(readIndex(v))!==seatAtVol)clearSeat(true);
    if(!seatRef||!v.live||!v.state)return;
    const curve=M.seatCurve(v,Date.now());
    if(seatRef.setup!==roomKey(v)||(curve!==null&&curve!==seatRef.curve))clearSeat(true);
  }
  function seatCandidate(v){
    const vol=linkedDb(readIndex(v)),reading=value('seatDb');
    if(vol===null||vol!==seatAtVol||seatRef||vBusy(v)||v.turning||waiting||v.busy||M.seat({vol,refVol:vol,reading}).error)return null;
    const setup=roomKey(v),curve=M.seatCurve(v,Date.now());
    return setup&&curve?{setup,curve,reading,refVol:vol}:null;
  }
  function useSeat(e){
    const v=ui.view(),candidate=seatCandidate(v);
    if(!e.isTrusted||root.hidden||document.hidden||model!=='lyd5'||mode!=='seat'||
       !candidate||e.detail&&seatPress!==JSON.stringify(candidate))return;
    if($('seatSave').checked){
      if(!scale||port!==0||!saveProfile(v,true)||!memory.save(v,candidate,value('seatDist'),gain)){
        seatNotice=t('Could not save. Check the X8 and try again.','Kaydedilemedi. X8’i kontrol et ve tekrar dene.');
        update();return;
      }
      candidate.saved=true;
      seatNotice=t('Saved for the same setup and passage.','Aynı kurulum ve kayıt için kaydedildi.');
    }
    seatRef=candidate;seatPress=seatAtVol=null;remeasure=false;update();
  }
  function seatInfo(v,current){
    const curve=linked?M.seatCurve(v,Date.now()):null;
    const needsEQ=linked&&v.state?.peqEnable===1&&curve===null;
    $('refDb').disabled=linked;
    $('seatDb').disabled=!!seatRef||linked&&current===null;
    if(linked)$('refDb').value=seatRef||current!==null?fmt(Math.abs(seatRef?.refVol??current),2):'';
    $('seatActions').hidden=!linked;
    $('seatCheck').hidden=!needsEQ;
    $('seatCheck').disabled=!v.live||vBusy(v)||v.busy||v.turning;
    $('seatUse').hidden=!!seatRef||needsEQ;
    $('seatUse').disabled=!seatCandidate(v);
    $('seatClear').hidden=!seatRef;
    const storage=typeof window.X8?.setSeatReference==='function'&&v.connected&&!v.demo;
    $('seatSaveLabel').hidden=!storage||!linked||!scale||port!==0||!!seatRef;
    $('seatForget').hidden=!storage||!memory.stored()||!!seatRef;
    $('seatHint').textContent=seatNotice?seatNotice:!linked?t('Use the same seat, music passage, source level and speaker settings. Link the X8 to follow its volume.','Koltuk, müzik bölümü, kaynak sesi ve hoparlör ayarları aynı kalmalı. Sesi izlemek için X8’i eşleştir.'):
      remeasure?t('Setup changed. Check the X8 link and measure again.','Kurulum değişti. X8 eşleşmesini kontrol edip yeniden ölç.'):
      current===null?t('Check the X8 link and volume range.','X8 eşleşmesini ve ses aralığını kontrol et.'):
      needsEQ?t('Check the selected EQ before using a seat reading.','Ölçümü kullanmadan önce seçili EQ’yu kontrol et.'):
      seatRef?t('Linked for this session. Measure again if you move or change the passage or source level.','Bu oturum için bağlı. Konum, müzik bölümü veya kaynak sesi değişirse yeniden ölç.'):
      v.state?.dacVolumeDirect!==0||!curve?t('Check passthrough and PEQ on the X8.','X8’de doğrudan geçişi ve PEQ’yu kontrol et.'):
      !roomKey(v)?t('Set both speakers’ sensitivity and your listening distance.','İki hoparlörün hassasiyetini ve dinleme mesafeni gir.'):
      t('Enter the meter reading at your seat for this X8 level. Keep the same passage and source level.','Bu X8 seviyesinde koltukta ölçtüğün değeri gir. Müzik bölümü ve kaynak sesi aynı kalmalı.');
  }
  function result(v){
    if(model==='t5')return M.t5(value(unit==='mW'?'hpMw':'hpMv'),unit);
    const metres=value('seatDist');
    if(mode==='signal')return M.pair(value('lineMv'),metres,gain);
    const p=readIndex(v);
    const vol=linked?linkedDb(p):cut('splDb');
    if(linked&&vol===null)return {error:'link'};
    if(mode==='seat'){
      if(!linked)return M.seat({vol,refVol:cut('refDb'),reading:value('seatDb')});
      if(!seatRef)return {error:'measure'};
      if(seatRef.setup!==roomKey(v)||seatRef.curve!==M.seatCurve(v,Date.now()))return {error:'link'};
      return M.seat({...seatRef,vol});
    }
    return M.settings({vol,signal:track?.db??value('songRms'),trim:cut('sourceTrim'),full:value('lineRef'),metres,switchDb:gain});
  }
  function update(){
    const v=ui.view();
    checkSeat(v);
    const p=readIndex(v),hp=model==='t5',r=result(v);
    const isSeat=!hp&&mode==='seat',db=cut('splDb');
    $('levelRoom').hidden=isSeat&&!linked;
    const quick=canScale(v,p)&&!$('splDb').value&&!hp&&mode!=='signal';
    $('levelMode').textContent=hp?t('Per ear · Model','Kulak başına · Model'):isSeat?t('Seat · Estimate','Koltuk · Tahmin'):
      (mode==='settings'?(port?'RCA':'XLR'):'LYD 5')+t(' · Estimate',' · Tahmin');
    $('levelValue').textContent=range(r);
    $('levelSub').textContent=r.error==='range'?t('Outside the model range','Model aralığı dışında'):
      r.error==='link'?t('No matching X8 level','Eşleşen X8 seviyesi yok'):
      r.error==='measure'?t('Measure at your seat','Koltukta ölçüm yap'):
      r.error?hp?t('Enter one channel below','Aşağıya tek kanal değerini gir'):
      mode==='signal'?t('Enter the signal voltage','Sinyal gerilimini gir'):
      quick&&$('linkBox').open?t('Check the X8 display','X8 ekranını kontrol et'):
      !Number.isFinite(db)?t('Enter the X8 display value','X8 ekranındaki değeri gir'):t('Check the fields below','Aşağıdaki değerleri kontrol et'):
      hp?fmt(r.mv,2)+' mV RMS · '+fmt(r.mw,5)+' mW':isSeat?'Δ '+fmt(r.delta)+' dB':
      (gain===null?t('All switches','Tüm konumlar'):t('Stereo pair','Stereo çift'))+' · '+fmt(r.mv,1)+' mV';
    $('levelWarning').textContent=r.headroom?t('Full-scale peaks may overload the LYD input.','Tam düzeydeki tepeler LYD girişini aşabilir.'):'';
    $('levelRuler').classList.toggle('empty',!!r.error);
    if(!r.error){
      const x=n=>Math.min(100,Math.max(0,n-20));
      const bar=$('levelRuler').firstElementChild;
      bar.style.left=x(r.lo)+'%';bar.style.width=(x(r.hi)-x(r.lo))+'%';
    }
    for(let i=0;i<3;i++){
      const n=r.rows?.[i];
      $('gain'+i).querySelector('strong').textContent=Number.isFinite(n)?fmt(n,0)+' dB SPL':n===null?'↑':'—';
    }
    $('songReadout').textContent=fmt(track?.db??value('songRms'))+' dB RMS';
    $('songSource').textContent=track?t('File · ','Dosya · ')+fmt(track.seconds)+' s':t('Assumed','Varsayılan');
    $('trackPick').disabled=waiting;
    const current=linkedDb(p);
    if(isSeat)seatInfo(v,current);
    if(typedAt&&(!p||typedAt!==p.key+':'+p.index))typedAt=null;
    $('linkBox').hidden=!p&&!points.length&&!linked;
    $('levelVolume').classList.toggle('hasLink',!$('linkBox').hidden);
    offer=quick?p.key+':'+p.index:null;
    $('linkScale').hidden=!quick;
    $('linkScale').disabled=vBusy(v)||v.busy||waiting;
    const candidate=quick?fmt(M.scaleDb(p.index)).replace('.',t('.',','))+' dB':'';
    $('scalePrompt').textContent=quick?t('X8 shows '+candidate+'?', 'X8’de '+candidate+' mi?'):'';
    $('linkGuide').textContent=quick?t('Different? Enter two X8 readings manually.','Farklıysa iki X8 değerini elle eşleştir.'):
      linked&&p&&!sameSetup(p)?t('Clear to check the new setup.','Yeni ayarı kontrol etmek için temizle.'):
      scale?t('X8 scale · SPL depends on the music and speaker settings.','X8 ölçeği · SPL, müziğe ve hoparlör ayarlarına bağlıdır.'):
      linked?'':t('Copy the digits on the X8. Tap Match, then repeat at a quieter setting. Keep passthrough off.','X8 ekranındaki sayıyı gir ve eşleştir. Sesi kısıp tekrarla. Doğrudan geçiş kapalı olmalı.');
    $('linkHint').textContent=linked?(current!==null?
      (scale?t('Following X8 scale','X8 ölçeği izleniyor'):t('Linked · ','Bağlı · ')+p.index+' → '+fmt(current)+' dB'):
      !sameSetup(p)?t('Check setup or EQ','Ayarı veya EQ’yu kontrol et'):t('Outside linked range','Bağlı aralık dışında')):quick?
      t('Below full output','Tam çıkıştan fark'):p?
      t('Manual · X8 index ','Elle · X8 kademesi ')+p.index:t('Manual estimate','Elle tahmin');
    $('splDb').disabled=linked;
    if(linked){
      $('splDb').value=current===null?'':fmt(Math.abs(current));
      $('splDb').placeholder='—';
    }
    $('linkActions').hidden=quick;
    $('linkSave').hidden=linked;
    $('linkSave').disabled=vBusy(v)||!(p&&typedAt===p.key+':'+p.index&&Number.isFinite(db)&&db>=-120);
    $('linkReset').disabled=!linked&&!points.length;
    $('linkStatus').textContent=warning||points.map(a=>a.index+' → '+fmt(a.db)+' dB').join('   /   ')+
      (points.length===1?t('  ·  1/2 saved. Match another setting.','  ·  1/2 kaydedildi. Bir ayar daha eşleştir.'):'');
    refreshBadge(v);
  }
  // Only a matching live route and a confirmed scale or two anchors can drive the dial.
  // A manual test, the T5 power calculator and demo values never feed it.
  const vBusy=v=>v.volumeAction==='sending'||v.controlAction==='sending'||!!v.diagnostic?.running;
  let saved=null,waitingForDevice=false;
  function loadSaved(){
    try{
      const data=JSON.parse(window.X8?.getSpeakerSetup?.()||'null');
      const {anchors,route,metres,trim,full,signal,switchDb}=data||{};
      if(typeof route!=='string'||!Array.isArray(anchors)||anchors.length!==2||
         !anchors.every(a=>a&&M.interpolate(anchors,a.index)!==null)||
         ![metres,trim,full,signal].every(Number.isFinite)||
         M.settings({vol:anchors[0].db,metres,trim,full,signal,switchDb}).error)return null;
      return {anchors,route,metres,trim,full,signal,switchDb};
    }catch(_){return null;}
  }
  // The host is already tracked by the native address preference. Omit it from
  // the speaker profile. Never save a filename, file analysis or a seat measurement.
  function snapshot(p){
    if(!sameSetup(p)||!linked||scale||mode!=='settings'||model!=='lyd5'||track||waiting)return null;
    return {route:p.signal,anchors:points,metres:value('seatDist'),trim:cut('sourceTrim'),
      full:value('lineRef'),signal:value('songRms'),switchDb:gain};
  }
  function remember(){
    const v=ui.view(),data=snapshot(readIndex(v));
    if(!data||vBusy(v)||result(v).error)return false;
    try{
      if(!window.X8?.setSpeakerSetup?.(JSON.stringify(data)))return false;
      saved=data;sync(v);return true;
    }catch(_){return false;}
  }
  function forget(){
    try{
      if(!window.X8?.setSpeakerSetup?.(''))return false;
      saved=null;sync(ui.view());return true;
    }catch(_){return false;}
  }
  function setup(){
    const a=ui.view().state;
    open(a?.output===2?'t5':'lyd5');
    if(model!=='lyd5')return;
    if([0,1].includes(a?.output))choosePort(a.output);
    if(mode==='signal')mode='settings';
    apply();
    $('linkBox').open=!$('linkBox').hidden&&(!linked||!sameSetup(readIndex(ui.view())));
  }
  function reuse(){
    const v=ui.view(),a=v.state;
    if(!saved||!a||![0,1].includes(a.output)||vBusy(v)||waiting||points.length||linked)return false;
    // Require a new explicit tap for every connection, even if the IP matches.
    const p=readIndex(v,a.output);
    if(!p||p.signal!==saved.route)return false;
    if(!root.childElementCount||root.lang!==window.X8Locale.get()){
      init();root.lang=window.X8Locale.get();
    }
    clearSeat();model='lyd5';mode='settings';port=a.output;autoPort=false;gain=saved.switchDb;track=null;
    $('lineRef').value=saved.full;$('sourceTrim').value=Math.abs(saved.trim);
    $('seatDist').value=saved.metres;$('songRms').value=saved.signal;$('songNote').textContent='';
    points=saved.anchors.slice();context=p.key;linked=true;warning='';typedAt=null;
    apply();return true;
  }
  // The default model is a direct-sound estimate for a pair on variable XLR.
  // Store only physical settings and an assumed music level. File analyses,
  // raw EQ, addresses and values entered in the manual T5 calculator stay out.
  function loadProfile(v){
    profile=v.demo?DB.defaults:DB.profile();
    if(!v.demo)memory.reload();
    editProfile=false;bankRequest='';activeOutput=null;
    gain=profile.switchDb;
    if($('seatDist'))fillProfile();
  }
  function fillProfile(){
    gain=profile.switchDb;
    $('seatDist').value=profile.metres;
    $('lineRef').value=port===0?profile.full:2.1;
    $('sourceTrim').value=Math.abs(profile.trim);
    $('songRms').value=profile.signal;
  }
  function saveProfile(v,geometryOnly=false){
    if(!DB.fresh(v)||v.state.output!==0||v.state.dacVolumeDirect!==0||port!==0||
       v.previewActive||vBusy(v)||waiting||model!=='lyd5')return false;
    const data={...profile,metres:value('seatDist'),switchDb:gain};
    if(!geometryOnly&&mode==='settings'&&!track)
      Object.assign(data,{full:value('lineRef'),signal:value('songRms'),trim:cut('sourceTrim')});
    if(!DB.valid(data))return false;
    try{
      if(!window.X8?.setListeningProfile?.(JSON.stringify(data)))return false;
      profile=data;editProfile=false;return true;
    }catch(_){return false;}
  }
  function refreshBadge(v){
    const a=v.state,p=readIndex(v),current=sameSetup(p);
    const matched=linkedDb(p)!==null;
    const r=matched&&model==='lyd5'&&mode!=='signal'?result(v):null;
    const estimate=r&&!r.error?r:null;
    // A measured reference is shown only for the same confirmed signal path.
    // Resolve it without changing manual inputs or opening the calculator.
    const canAuto=!linked&&!points.length&&DB.fresh(v)&&a.output===0&&a.dacVolumeDirect===0;
    const ref=canAuto?memory.restore(v,profile.metres,profile.switchDb):null;
    const fromSeat=ref?M.seat({...ref,vol:M.scaleDb(a.volume)}):null;
    const auto=canAuto&&!ref?DB.estimate(v,profile):null;
    const text=estimate?'≈ '+range(r)+' dB SPL':'';
    const badge=$('levelBadge');
    if(badge&&badge.textContent!==text)badge.textContent=text;
    const line=[0,1].includes(a?.output)?readIndex(v,a.output):null;
    const data=estimate?snapshot(p):null;
    display.render(v,{
      estimate:estimate?(r.lo===r.hi?fmt(r.lo):range(r)):Number.isFinite(fromSeat?.lo)?fmt(fromSeat.lo):'',
      profileEstimate:auto,
      source:fromSeat||mode==='seat'?t('Seat reference','Koltuk referansı'):
        track?t('File average','Dosya ortalaması'):t('Assumed music level','Varsayılan müzik seviyesi'),
      scale:scale&&matched,canScale:canScale(v,line)&&(a.output!==port||!$('splDb')?.value),
      matches:current?points.length:0,matched,changed:!!((linked||points.length)&&!current),
      live:!!line,headroom:!!estimate?.headroom,stored:!!saved,
      reuse:!!(saved&&line&&!linked&&!points.length&&!waiting&&!vBusy(v)&&saved.route===line.signal),
      remember:!!(data&&!vBusy(v)&&JSON.stringify(data)!==JSON.stringify(saved))
    });
  }
  function clear(){
    if(linked)$('splDb').value='';
    resetLink();$('splDb').placeholder='';update();
  }
  function pick(){
    if(waiting)return;
    try{waiting=!!window.TrackLevel?.pick();}catch(e){waiting=false;}
    $('songNote').textContent=waiting?t('First 30 s · No playback','İlk 30 sn · Ses çalınmaz'):
      t('Use the Android app to select a local file.','Yerel dosyayı Android uygulamasından seç.');
    update();
  }
  window.x8TrackLevel=(ok,db,seconds,reason)=>{
    if(!waiting)return;
    waiting=false;
    if(ok&&Number.isFinite(db)&&db>=-150&&db<=3.011&&Number.isFinite(seconds)&&seconds>0&&seconds<=30.01){
      track={db,seconds};
      const slider=$('songRms');
      slider.min=Math.min(-60,Math.floor(db));slider.max=Math.max(0,Math.ceil(db));slider.value=db;
      $('songNote').textContent=t('File average · Player and X8 processing excluded.','Dosya ortalaması · Oynatıcı ve X8 işlemleri hariç.');
    }else if(reason!=='cancelled'){
      track=null;
      $('songNote').textContent=reason==='silence'?t('Silent excerpt. Using the slider.','Sessiz bölüm. Kaydırıcı kullanılıyor.'):
        t('Couldn’t analyze file. Using the slider.','Dosya incelenemedi. Kaydırıcı kullanılıyor.');
    }else $('songNote').textContent='';
    update();
  };
  function choosePort(i){
    if(i===port)return;
    resetLink();port=i;$('lineRef').value=port?'2.1':profile.full;
    $('splDb').value=$('refDb').value=$('seatDb').value='';$('splDb').placeholder='';
  }
  function init(){
    template();fillProfile();
    $('levelClose').onclick=()=>{
      if(editProfile&&model==='lyd5'&&port===0&&mode!=='signal'&&
         typeof window.X8?.setListeningProfile==='function'&&!saveProfile(ui.view())){
        $('levelWarning').textContent=t('Check the values and XLR connection to save.','Kaydetmek için değerleri ve XLR bağlantısını kontrol et.');
        return;
      }
      close();refreshBadge(ui.view());
    };
    $('levelLyd').onclick=()=>{model='lyd5';apply();};
    $('levelT5').onclick=()=>{model='t5';apply();};
    modes.forEach((m,i)=>$('lv'+i).onclick=()=>{mode=m;apply();});
    function edited(){
      const v=ui.view();
      if(!v.demo&&v.state?.output===0&&v.state.dacVolumeDirect===0&&port===0&&model==='lyd5')
        editProfile=true;
    }
    [-6,0,6].forEach((g,i)=>$('gain'+i).onclick=()=>{gain=g;edited();apply();});
    $('gainUnknown').onclick=()=>{gain=null;edited();apply();};
    $('powerMode').onclick=()=>{unit='mW';apply();};
    $('voltMode').onclick=()=>{unit='mV';apply();};
    ['levelXlr','levelRca'].forEach((id,i)=>$(id).onclick=()=>{
      choosePort(i);apply();
    });
    $('trackPick').onclick=pick;
    $('seatUse').onpointerdown=()=>{seatPress=JSON.stringify(seatCandidate(ui.view()));};
    $('seatUse').onclick=useSeat;
    $('seatClear').onclick=$('seatForget').onclick=e=>{
      if(!e.isTrusted||root.hidden||ui.view().demo)return;
      if((e.currentTarget===$('seatForget')||seatRef?.saved)&&memory.stored()&&!memory.forget()){
        seatNotice=t('Could not remove saved reading.','Kayıt silinemedi.');update();return;
      }
      clearSeat();update();
    };
    $('seatCheck').onclick=e=>{
      if(e.isTrusted&&!root.hidden&&linked&&mode==='seat'&&!$('seatCheck').disabled)ui.eq(true);
    };
    $('linkBox').ontoggle=update;
    $('linkScale').onpointerdown=()=>{pressed=offer;};
    $('linkScale').onclick=follow;
    $('linkSave').onclick=match;$('linkReset').onclick=clear;
    root.oninput=e=>{
      if(['seatDist','sourceTrim','lineRef','songRms'].includes(e.target.id))edited();
      if(e.target.id==='splDb'){
        e.target.value=e.target.value.replace(/^[−-]/,'');
        const p=readIndex(ui.view());
        typedAt=p?p.key+':'+p.index:null;warning='';
      }
      if(['refDb','sourceTrim'].includes(e.target.id))e.target.value=e.target.value.replace(/^[−-]/,'');
      if(e.target.id==='seatDb'){
        seatAtVol=linked&&e.target.value?linkedDb(readIndex(ui.view())):null;
        remeasure=false;
      }
      if(e.target.id==='songRms'){track=null;$('songNote').textContent='';}
      update();
    };
  }
  function open(which){
    if(!root.hidden)return;
    root.setAttribute('aria-label',t('Listening level','Dinleme seviyesi'));
    if(!root.childElementCount||root.lang!==window.X8Locale.get()){
      if(root.childElementCount){autoPort=true;resetLink();track=null;port=0;gain=null;unit='mW';mode='settings';}
      init();root.lang=window.X8Locale.get();
    }
    const v=ui.view();
    if(autoPort&&v.live&&!v.demo&&[0,1].includes(v.state?.output)){
      choosePort(v.state.output);autoPort=false;
    }
    opener=document.activeElement;
    container=$('tools').hidden?document.querySelector('main'):$('tools');
    model=which||(ui.view().state?.output===2?'t5':'lyd5');
    container.inert=true;$('tabs').inert=true;root.hidden=false;
    document.body.classList.add('modalOpen');apply();root.scrollTop=0;
    $('levelClose').focus({preventScroll:true});
    epoch=setInterval(()=>sync(ui.view()),1000);
  }
  function close(){
    if(root.hidden)return false;
    clearInterval(epoch);root.hidden=true;container.inert=false;
    if(container!==$('tools')){$('tabs').inert=false;document.body.classList.remove('modalOpen');}
    if(opener?.isConnected)opener.focus({preventScroll:true});
    return true;
  }
  function sync(v){
    if(session!==v){
      session=v;resetLink();autoPort=true;port=0;track=null;waiting=false;
      mode='settings';model='lyd5';
      // Pairing can replace the saved device. Android commits or clears
      // its calibration only when the first status response is accepted.
      waitingForDevice=v.connected&&!v.demo&&!v.state;
      saved=waitingForDevice?null:loadSaved();
      if(!waitingForDevice)loadProfile(v);
      if($('splDb')){
        $('splDb').value=$('refDb').value=$('seatDb').value='';
        $('splDb').placeholder='';
      }
    }
    if(waitingForDevice&&v.state){
      saved=loadSaved();loadProfile(v);waitingForDevice=false;
    }
    if(DB.fresh(v)&&activeOutput!==v.state.output){
      const output=v.state.output;
      if(activeOutput!==null){
        // Hardware route changes only switch the local profile. They never
        // request a gain, preset, input, output or volume change.
        bankRequest='';editProfile=false;
        if(root.hidden)autoPort=true;
        else{
          model=output===2?'t5':'lyd5';
          if(output===0||output===1)choosePort(output);
          apply();
        }
      }
      activeOutput=output;
    }
    if(DB.fresh(v)&&v.state.output===0&&v.state.peqEnable===1&&!v.peq&&!v.eqError&&
       !v.previewActive&&!vBusy(v)&&!v.turning&&memory.stored()){
      const token=JSON.stringify([v.state.version,v.state.input,v.state.output,v.state.peqSelect]);
      if(token!==bankRequest){
        bankRequest=token;
        Promise.resolve().then(()=>{if(v===ui.view()&&DB.fresh(v)&&v.state.output===0&&
          !v.peq&&!v.previewActive&&!v.turning&&!vBusy(v))ui.eq(true);});
      }
    }
    checkSeat(v);
    const p=readIndex(v),key=JSON.stringify([p,v.live,v.demo,vBusy(v),v.busy,
      mode==='seat'&&linked?[v.eqAt,!!M.seatCurve(v,Date.now()),!!seatRef,remeasure]:null]);
    if(!root.hidden&&lastState!==key){lastState=key;update();}
    refreshBadge(v);
  }
  return {open,close,sync};
};
