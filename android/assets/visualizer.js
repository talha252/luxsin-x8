'use strict';
window.X8Visualizer=function({$,ui,icon,dial,openRack}){
  const root=$('visualizer'),main=document.querySelector('main');
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const api=window.X8Audio,meters=window.X8Meters;
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(x,lo));
  const view={yaw:.32,pitch:0};
  const bands=72;
  let rows=32,style,peaks=null,peakAt=0,saveTimer=0;
  const floor=()=>Array(bands).fill(-96);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let source='demo',status='',paused=false,eq=false,focus='',dock=null,sheet=false;
  let lMeter,rMeter,wMeter,ledMeter,hMeter,pair,history,curves,range,library,drag,raf=0,last=0,clock=0;
  let lastNeedle=0,levelL=0,levelR=0;
  let left=-96,right=-96,rate=0,seq=null,since=0,quiet=0,lastRead=0;
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
  function template(){
    root.innerHTML='<div class="visPage">'+
    '<div class="visHead"><button id="visClose" aria-label="'+t('Back','Geri')+'">'+icon('next')+'</button>'+
    '<h2 id="visTitle">'+t('Visualizer','Görselleştirici')+'</h2><span id="visSource"></span>'+
    '<button id="visRack" aria-haspopup="dialog" aria-label="'+t('Audio rack','Ses paneli')+'">'+window.X8Icons.svg('mic')+'</button>'+
    '<button id="visLook" aria-haspopup="dialog" aria-expanded="false" aria-label="'+t('Themes and settings','Temalar ve ayarlar')+'">'+icon('mix')+'</button></div>'+
    '<div class="visBody">'+
    '<section class="visGraph"><div class="visTop"><div class="visModes">'+
    '<button id="visSpectrum" aria-pressed="true">'+t('3D spectrum','3B spektrum')+'</button>'+
    '<button id="visEQ" aria-pressed="false">'+t('EQ curves','EQ eğrileri')+'</button></div>'+
    '<button id="visExpand" aria-label="'+t('Expand graph','Grafiği büyüt')+'">'+icon('expand')+'</button></div>'+
    '<div class="visField"><span id="visModelNote" hidden>'+t('Filters only · 48 kHz','Yalnızca filtreler · 48 kHz')+'</span><canvas id="visPlot" tabindex="0" role="img" aria-label="'+
      t('Frequency spectrum. Drag or use arrow keys to change the view.','Frekans spektrumu. Görünümü değiştirmek için sürükle veya yön tuşlarını kullan.')+'"></canvas></div>'+
    '<div class="visMeta"><span id="visBandInfo"></span><select id="visPreset" aria-label="'+t('Preview profile','Önizleme profili')+'" hidden></select>'+
    '<button id="visReset" aria-label="'+t('Reset viewing angle','Bakış açısını sıfırla')+'">'+icon('refresh')+'</button></div></section>'+
    '<section class="visMeters"><div class="visTop"><h3 id="visMeterTitle"><span>Stereo </span>VU</h3><small>0 VU = −18 dBFS</small>'+
    '<button id="visPin" aria-label="'+t('Show meters in Overview','Göstergeleri Genel Bakış’ta göster')+'">'+icon('dial')+
      t('Overview','Genel Bakış')+'</button>'+
    '<button id="visWide" aria-label="'+t('Expand meters','Göstergeleri büyüt')+'">'+icon('expand')+'</button></div>'+
    '<div class="visPair"><div class="visBezel visWin"><canvas id="visW" role="img"></canvas></div>'+['L','R'].map(id=>'<div class="visChannel"><div class="visBezel"><canvas id="vis'+id+'" aria-hidden="true"></canvas></div>'+
      '<div class="visValue"><b>'+id+'</b><output id="visDb'+id+'" aria-live="off"></output><span>dBFS</span></div></div>').join('')+
    '</div></section></div>'+
    '<div class="visBottom"><div id="visMessage" role="status"></div><div class="visActions">'+
    '<button id="visOther"></button><button id="visStart"></button></div></div>'+
    '<div id="visSheet" role="dialog" aria-labelledby="visSheetTitle" hidden></div></div>';
  }
  // Each renderer owns its held peaks, overload indicator or falling bars.
  // A source boundary discards those values. A deliberate pause keeps them.
  function resetMeters(){
    if(!pair)return;
    lMeter=meters.meter($('visL'),'L');rMeter=meters.meter($('visR'),'R');
    wMeter=meters.analyzer($('visW'));ledMeter=meters.led($('visW'));hMeter=meters.hybrid($('visW'));
  }
  function clear(){
    resetMeters();
    history=Array.from({length:rows},floor);peaks=null;peakAt=0;
    levelL=levelR=lastNeedle=0;left=right=-96;seq=null;rate=0;lastRead=0;quiet=0;
  }
  // Silent, deterministic demonstration. It never substitutes for a missing audio stream.
  function demo(time){
    const beat=.5+.5*Math.sin(time*6.2);
    const bell=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,2));
    const a=.18+.09*Math.sin(.97*time),b=.48+.093*Math.cos(1.45*time),c=.79+.08*Math.sin(time*1.9);
    const data=Array.from({length:bands},(_,i)=>{
      const x=i/(bands-1);
      const y=(.68+.26*beat)*bell(x,a,.084)+(.47+.15*Math.sin(time*3))*bell(x,b,.096)+
        (.35+.15*Math.cos(time*4.2))*bell(x,c,.075)+.08*Math.sin(x*32+time*3)+.025*Math.cos(x*105+time*4);
      return clamp(-71+61*y,-83,-10);
    });
    return {bands:data,left:-22+4.7*Math.sin(time*3)+2*beat,right:-22+5*Math.cos(time*2.7)+2*beat,rate:0};
  }
  function accept(f){
    if(!f||!Array.isArray(f.bands)||f.bands.length!==bands||!f.bands.every(Number.isFinite)||
      !Number.isFinite(f.left)||!Number.isFinite(f.right))return false;
    // Smoothing blends with the previous row. Peaks fall at 12 dB per second.
    const s=style.smooth,prev=history[0],row=s?f.bands.map((v,i)=>s*prev[i]+(1-s)*v):f.bands.slice();
    history.pop();history.unshift(row);
    const now=performance.now(),drop=peakAt?12*Math.min(1,(now-peakAt)/1000):0;peakAt=now;
    peaks=peaks?peaks.map((v,i)=>Math.max(v-drop,row[i])):row.slice();
    left=clamp(f.left,-96,4);right=clamp(f.right,-96,4);
    rate=Number.isFinite(f.rate)?f.rate:0;
    return true;
  }
  function showDemo(){
    if(source==='phone')stopAudio();
    source='demo';status='';paused=reduced.matches;clock=2.4;clear();
    for(let i=rows-1;i>=0;i--)accept(demo(clock-i*.054));
    update();paint();
  }
  function stopAudio(){try{api?.stop();}catch(e){}}
  function poll(now){
    let s;
    try{s=JSON.parse(api.state());}catch(e){s={status:'failed'};}
    if(!s||!['running','asking','denied','failed','stopped','unsupported','idle'].includes(s.status))
      s={status:'failed'};
    if(s.status==='asking'){status='asking';return;}
    if(s.status!=='running'){
      clear();status=s.status==='idle'?'stopped':s.status;
      if(status==='failed')stopAudio();
      source='off';return;
    }
    if(s.seq!==seq&&accept(s.frame)){
      seq=s.seq;since=now;
      if(Math.max(left,right)>-89)quiet=0;
      else if(!quiet)quiet=now;
    }
    const delayed=now-since>1100;
    if(delayed){
      if(status!=='silent'){const stale=seq;clear();seq=stale;}
      status='silent';
    }
    else status=quiet&&now-quiet>1400?'silent':'running';
  }
  function begin(){
    source='phone';status='asking';paused=false;clear();since=performance.now();
    try{if(!api||!api.start())poll(since);}catch(e){source='off';status='failed';}
    update();paint();
  }
  function update(){
    const live=source==='phone',pending=source==='explain',sample=source==='demo';
    const messages={
      explain:t('Android asks to share your screen. Only media audio is analyzed. Nothing is saved.','Android ekran paylaşımı ister. Yalnızca medya sesi incelenir. Kayıt yapılmaz.'),
      asking:t('Waiting for Android approval…','Android onayı bekleniyor…'),
      denied:t('Permission declined. Audio is off.','İzin verilmedi. Ses analizi kapalı.'),
      failed:t('Audio unavailable. Start your music and retry.','Sese erişilemiyor. Müziği açıp tekrar dene.'),
      stopped:t('Audio analysis stopped.','Ses analizi durdu.'),
      silent:t('No signal. Play music on this phone. Some apps block capture.','Sinyal yok. Bu telefonda müzik çal. Bazı uygulamalar erişimi engeller.'),
      unsupported:t('Playback capture needs Android 10 or newer.','Ses analizi Android 10 ve üzerini gerektirir.')
    };
    set('visSource',sample?(paused?t('Paused','Duraklatıldı'):'Demo'):live&&status==='running'?
        t('Phone audio','Telefon sesi'):live&&status==='silent'?t('No signal','Sinyal yok'):t('Idle','Beklemede'));
    $('visSource').classList.toggle('visOn',live&&status==='running');
    $('visPin').hidden=!canDock();
    $('visPin').disabled=!sample&&(!live||status==='asking');
    if(dock){
      set('overviewSource',sample?(paused?t('Demo paused','Demo durdu'):'Demo'):
        live?$('visSource').textContent:t('Audio off','Ses kapalı'));
      $('overviewSource').classList.toggle('visOn',live&&status==='running');
      set('overviewStop',live?t('Stop','Durdur'):t('Show EQ','EQ’ya dön'));
      $('overviewStop').classList.toggle('visStop',live);
    }
    const msg=messages[status]||'';
    set('visMessage',msg);$('visMessage').hidden=!msg;
    set('visOther',sample?(paused?t('Play demo','Demoyu oynat'):t('Pause demo','Demoyu durdur')):'Demo');
    set('visStart',live?t('Stop','Durdur'):pending?t('Start','Başlat'):t('Use phone audio','Telefon sesini kullan'));
    $('visStart').hidden=!api;
    $('visStart').classList.toggle('visStop',live);
    const meta=eq?'±'+range+' dB':(rate?(rate/1000)+' kHz · ':'')+t('72 bands','72 bant')+' · '+t('Drag to rotate','Döndürmek için sürükle');
    set('visBandInfo',meta);
  }
  function profiles(){
    const v=ui.view(),bank=v.peq;
    library=window.X8Profiles.map(p=>({p,name:p.name}));
    let selection=v.state?.output===2?0:3;
    if(bank?.peq&&(v.demo||v.live&&v.eqAt&&Date.now()-v.eqAt<30000)){
      const p=bank.peq[bank.peqSelect];
      if(p&&!p.invalid&&Array.isArray(p.filters)&&window.X8EQ.response({...p,preamp:0},48000).points.length){
        selection=library.length;
        library.push({p,name:(v.demo?'Demo':'X8')+' · '+p.name});
      }
    }
    $('visPreset').replaceChildren();
    library.forEach(({name},i)=>$('visPreset').add(new Option(name,String(i))));
    $('visPreset').value=String(selection);
  }
  function loadModel(){
    const preset=library[Number($('visPreset').value)].p;
    // The far edge is flat. Each layer adds a share of the next filter's dB
    // response. Only the front edge is the complete filter-only model at 48 kHz.
    const slices=preset.filters.map(f=>window.X8EQ.response({preamp:0,filters:[f]},48000));
    const values=slices.map(m=>Array.from({length:bands},(_,i)=>m.gainAt(30*Math.pow(16000/30,i/(bands-1)))));
    curves=Array.from({length:rows},(_,r)=>{
      const progress=(1-r/(rows-1))*slices.length;
      return Array.from({length:bands},(_,i)=>values.reduce((v,f,j)=>v+f[i]*clamp(progress-j,0,1),0));
    });
    range=Math.max(4,Math.ceil(Math.max(...curves.flat().map(Math.abs))));
  }
  function graph(show){
    eq=show;
    $('visEQ').setAttribute('aria-pressed',String(eq));
    $('visSpectrum').setAttribute('aria-pressed',String(!eq));
    $('visPreset').hidden=!eq;
    $('visPlot').setAttribute('aria-label',eq?t('Modeled filters at 48 kHz without preamp. Drag to rotate.','48 kHz, ön kazançsız filtre modeli. Döndürmek için sürükle.'):
      t('3D spectrum. Drag to rotate.','3B spektrum. Döndürmek için sürükle.'));
    if(eq)loadModel();
    $('visModelNote').hidden=!eq;
    update();paint();
  }
  // Meter sensitivity. Optionally follow the X8's own VU offset (0.5 dB steps).
  function offset(){
    if(style.x8offset){
      const v=ui.view(),n=v?.state?.vuSensor;
      if(Number.isInteger(n)&&(v.demo||window.X8Db.fresh(v)))return n/2;
    }
    return style.offset;
  }
  // The meter shows this phone's signal. The X8 lines come from its last verified status.
  function hybridInfo(){
    const meter=(source==='phone'?(status==='running'?t('Phone audio','Telefon sesi'):t('No signal','Sinyal yok')):
      source==='demo'?'Demo':t('Audio off','Ses kapalı'))+(rate?' · '+rate/1000+' kHz':'');
    const v=ui.view(),a=v?.state;
    if(!a)return {title:t('No X8 connected','X8 bağlı değil'),big:'—',lines:[t('Meter','Gösterge')+' · '+meter]};
    const r=window.X8Db.read(v);
    return {title:r.heading+' · '+r.caption,big:r.number+(r.showDb?' dB':''),
      lines:[a.audioFormat||t('Format unknown','Biçim bilinmiyor'),t('Meter','Gösterge')+' · '+meter]};
  }
  // Interpolate in needle deflection (amplitude) between 25 Hz audio updates.
  // The numeric readout always uses the native analyzer's most recent value.
  function paint(skipMesh=false){
    const now=performance.now();
    if((root.hidden&&!dock)||document.hidden)return;
    if(!dock&&!skipMesh&&focus!=='meters')meters.surface($('visPlot'),eq?curves:history,view,eq?range:0,peaks);
    if(dock||focus!=='graph'){
      const a=!lastNeedle||paused||reduced.matches?1:1-Math.exp(-Math.max(0,now-lastNeedle)/(38*Math.pow(10,style.damp)));
      lastNeedle=now;
      levelL+=a*(Math.pow(10,left/20)-levelL);levelR+=a*(Math.pow(10,right/20)-levelR);
      const live=source==='phone'||source==='demo'&&!paused,off=offset();
      const dl=20*Math.log10(levelL)+off,dr=20*Math.log10(levelR)+off;
      if(style.meter==='winamp')wMeter(history[0],live);
      else if(style.meter==='led')ledMeter([dl,dr],live);
      else if(style.meter==='hybrid')hMeter(Math.max(dl,dr),hybridInfo());
      else{lMeter(dl);rMeter(dr);}
      if(!lastRead||now-lastRead>110||paused){
        const format=v=>v<=-95?'−∞':v.toFixed(1).replace('-','−');
        set('visDbL',format(left));set('visDbR',format(right));lastRead=now;
      }
    }
  }
  function tick(now){
    if((root.hidden&&!dock)||document.hidden)return;
    const delta=now-last;
    if(delta>=(reduced.matches?150:31)){
      last=now;
      if(source==='demo'&&!paused){
        clock+=Math.min(100,delta)/1000;accept(demo(clock));paint(eq);
      }else if(source==='phone'){
        const before=status+rate;poll(now);
        const changed=before!==status+rate;
        if(changed)update();
        paint(eq&&!changed);
      }
    }else if(!reduced.matches&&(dock||focus!=='graph')&&now-lastNeedle>=12)paint(true);
    if((source==='demo'&&!paused)||source==='phone')raf=requestAnimationFrame(tick);
  }
  function animate(){cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(tick);}
  function expand(key){
    focus=focus===key?'':key;root.dataset.focus=focus;
    for(const [name,id] of [['graph','visExpand'],['meters','visWide']]){
      const zoom=focus===name;
      $(id).setAttribute('aria-pressed',String(zoom));
      $(id).setAttribute('aria-label',zoom?t('Restore both','İkisini göster'):
        name==='graph'?t('Expand graph','Grafiği büyüt'):t('Expand meters','Göstergeleri büyüt'));
      $(id).innerHTML=icon(zoom?'shrink':'expand');
    }
    lastRead=0;paint();
  }
  function rotate(yaw,pitch){
    view.yaw=clamp(yaw,-1,1);view.pitch=clamp(pitch,-1,1);paint();
  }
  // Move the same two canvases and keep a single analyzer, consent and animation loop.
  // The preset body is rebuilt on status refresh. Its sibling stays mounted.
  function canDock(){
    return !!$('dashTools')&&document.body.dataset.screen==='dashboard'&&!!ui.view().state;
  }
  function pin(){
    if(root.hidden||!canDock()||$('visPin').disabled)return;
    dial.cancel();
    dock=document.createElement('section');
    dock.id='overviewMeters';dock.className='panel';dock.translate=false;
    dock.setAttribute('aria-label',t('Stereo VU meters','Stereo VU göstergeleri'));
    dock.innerHTML='<div class="visTop"><span id="overviewSource" role="status"></span>'+
      '<small>0 VU = −18 dBFS</small><button id="overviewStop"></button>'+
      '<button id="overviewExpand" aria-label="'+t('Open visualizer','Görselleştiriciyi aç')+'">'+icon('expand')+'</button></div>';
    dock.append(root.querySelector('.visPair'));
    $('dashboard').querySelector('.presetCard').hidden=true;
    $('dashboard').append(dock);
    root.hidden=true;
    main.inert=$('tabs').inert=false;document.body.classList.remove('modalOpen');
    $('overviewStop').onclick=()=>close();
    $('overviewExpand').onclick=open;
    lastRead=0;update();paint();
    $('overviewExpand').focus({preventScroll:true});
  }
  function restore(){
    root.querySelector('.visMeters').append(dock.querySelector('.visPair'));
    dock.remove();dock=null;
    const preset=$('dashboard').querySelector('.presetCard');
    if(preset)preset.hidden=false;
  }
  function undock(){
    if(dock)close(false);
  }
  // Sheets opened from the dashboard can hide the Stop button. End capture
  // immediately without stealing focus or clearing the new sheet's inert state.
  const overlays=new MutationObserver(()=>{
    if(dock&&(main.inert||!$('shade').hidden))undock();
  });
  overlays.observe(main,{attributes:true,attributeFilter:['inert']});
  overlays.observe($('shade'),{attributes:true,attributeFilter:['hidden']});
  // Themes, palettes and display parameters. Stored on the phone only.
  const names={
    themes:{classic:['Classic','Klasik'],ocean:['Ocean','Okyanus'],neon:['Neon','Neon'],ridgeline:['Ridgeline','Sırt çizgisi'],
      ember:['Ember','Kor'],aurora:['Aurora','Kutup ışığı'],prism:['Prism','Prizma'],winamp:['Winamp','Winamp'],
      x8analog:['X8 analog','X8 analog'],x8led:['X8 LED','X8 LED'],x8hybrid:['X8 hybrid','X8 hibrit']},
    palettes:{gold:['Gold','Altın'],ocean:['Ocean','Okyanus'],synthwave:['Synthwave','Synthwave'],ember:['Ember','Kor'],
      aurora:['Aurora','Kutup ışığı'],ice:['Ice','Buz'],forest:['Forest','Orman'],prism:['Prism','Prizma'],winamp:['Winamp','Winamp'],blueglow:['Blue glow','Mavi ışık']},
    render:{mesh:['Mesh','Ağ'],ridges:['Ridges','Sırtlar']},
    color:{depth:['Depth','Derinlik'],frequency:['Frequency','Frekans'],height:['Level','Seviye']},
    params:{height:['Height','Yükseklik'],floor:['Floor','Alt sınır'],rows:['History','Geçmiş'],smooth:['Smoothing','Yumuşatma'],
      line:['Line width','Çizgi kalınlığı'],glow:['Glow','Parlama'],fill:['Fill','Dolgu'],damp:['Needle damping','İbre sönümü'],
      bars:['Bars','Çubuklar'],barFall:['Bar fall','Çubuk düşüşü'],peakFall:['Peak fall','Tepe düşüşü'],
      offset:['Sensitivity offset','Hassasiyet kaydırma'],segments:['Segments','Bölümler']},
    toggles:{grid:['Grid','Izgara'],peak:['Peak hold','Tepe tutma'],lamp:['Overload lamp','Aşırı yük lambası'],
      caps:['Peak hold','Tepe tutma'],pixel:['Pixel look','Piksel görünüm'],x8offset:['Use X8 VU offset','X8 VU kaydırmasını kullan']},
    meter:{needle:['Needle','İbreli'],led:['LED','LED'],hybrid:['Hybrid','Hibrit'],winamp:['Winamp','Winamp']},
    analyzer:{normal:['Normal','Normal'],fire:['Fire','Ateş'],line:['Line','Çizgi']},
    barColor:{winamp:['Classic','Klasik'],palette:['Palette','Palet']},
    groups:{render:['Render','Görünüm'],color:['Color by','Renklendirme'],meter:['Meter style','Gösterge türü'],
      analyzer:['Analyzer mode','Analiz modu'],barColor:['Bar colors','Çubuk renkleri']}
  };
  const say=pair=>t(pair[0],pair[1]);
  const shown={height:v=>'×'+v.toFixed(2),floor:v=>String(v).replace('-','−')+' dB',rows:v=>String(v),
    smooth:v=>Math.round(v*100)+'%',line:v=>'×'+v.toFixed(1),glow:v=>'×'+v.toFixed(1),fill:v=>'×'+v.toFixed(1),
    damp:v=>Math.round(38*Math.pow(10,v))+' ms',bars:v=>String(v),
    barFall:v=>Math.round(v*100)+'%/s',peakFall:v=>Math.round(v*100)+'%/s',
    offset:v=>(v>0?'+':'')+v.toFixed(1).replace('-','−')+' dB',segments:v=>String(v)};
  let memo=null;
  function loadStyle(){
    let raw=memo;
    try{const text=window.X8?.getVisualStyle?.();if(text)raw=JSON.parse(text);}catch(e){}
    return meters.use(raw);
  }
  function saveStyle(){
    clearTimeout(saveTimer);
    saveTimer=setTimeout(()=>{
      memo=style;
      try{window.X8?.setVisualStyle?.(JSON.stringify(style));}catch(e){}
    },300);
  }
  function sheetHtml(){
    const P=meters.params;
    const range=k=>'<label class="visRange"><span>'+say(names.params[k])+'</span><output id="visO_'+k+'"></output>'+
      '<input type="range" id="visP_'+k+'" data-param="'+k+'" min="'+P[k].min+'" max="'+P[k].max+'" step="'+P[k].step+'"></label>';
    const toggle=k=>'<label class="visSwitch"><input type="checkbox" id="visT_'+k+'" data-toggle="'+k+'"><span>'+say(names.toggles[k])+'</span></label>';
    const seg=k=>'<div class="visSeg" role="group" aria-label="'+say(names.groups[k])+'">'+
      meters.choices[k].map(v=>'<button data-choice="'+k+'" data-value="'+v+'">'+say(names[k][v])+'</button>').join('')+'</div>';
    return '<div class="visSheetHead"><h3 id="visSheetTitle">'+t('Look','Görünüm')+'</h3>'+
      '<button id="visStyleReset">'+t('Reset','Sıfırla')+'</button><button id="visStyleDone">'+t('Done','Tamam')+'</button></div>'+
      '<div class="visSheetBody"><h4>'+t('Themes','Temalar')+'</h4><div class="visChips">'+
      Object.keys(meters.themes).map(k=>'<button data-theme="'+k+'">'+say(names.themes[k])+'</button>').join('')+'</div>'+
      '<h4>'+t('Palette','Renk paleti')+'</h4><div class="visSwatches">'+
      Object.entries(meters.palettes).map(([k,p])=>'<button data-palette="'+k+'" aria-label="'+say(names.palettes[k])+'" style="--sw:linear-gradient(90deg,'+
        p.ramp.map(c=>'rgb('+c.join(',')+')').join(',')+');--face:'+p.face[1]+'"><i></i><span>'+say(names.palettes[k])+'</span></button>').join('')+'</div>'+
      '<h4>'+t('Spectrum','Spektrum')+'</h4>'+seg('render')+seg('color')+
      ['height','floor','rows','smooth','line','glow','fill'].map(range).join('')+toggle('grid')+toggle('peak')+
      '<h4>'+t('VU meters','VU göstergeleri')+'</h4>'+seg('meter')+
      // Each control shows only for the meter styles it affects.
      [['needle led hybrid',range('offset')+toggle('x8offset')+range('damp')],['needle hybrid',toggle('lamp')],
       ['led',range('segments')],['winamp',seg('analyzer')],['led winamp',seg('barColor')],
       ['winamp',range('bars')+range('barFall')],['led winamp',range('peakFall')+toggle('caps')],['winamp',toggle('pixel')]]
        .map(([on,html])=>'<div class="visGroup" data-for="'+on+'">'+html+'</div>').join('')+'</div>';
  }
  function syncSheet(){
    const box=$('visSheet');if(!box||box.hidden)return;
    box.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===style.theme)));
    box.querySelectorAll('[data-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.palette===style.palette)));
    box.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(style[b.dataset.choice]===b.dataset.value)));
    for(const k of Object.keys(meters.params)){
      const input=$('visP_'+k);
      if(Number(input.value)!==style[k])input.value=String(style[k]);
      set('visO_'+k,shown[k](style[k]));
    }
    for(const k of Object.keys(meters.toggles))$('visT_'+k).checked=style[k];
    box.querySelectorAll('[data-for]').forEach(d=>{d.hidden=!d.dataset.for.split(' ').includes(style.meter);});
  }
  function meterLayout(){
    if(!pair)return;
    pair.classList.toggle('wide',style.meter!=='needle');
    pair.dataset.meter=style.meter;
    if($('visMeterTitle'))$('visMeterTitle').innerHTML={winamp:t('Analyzer','Analizör'),led:t('LED','LED'),
      hybrid:t('X8 hybrid','X8 hibrit')}[style.meter]||'<span>Stereo </span>VU';
    $('visW').setAttribute('aria-label',$('visMeterTitle').textContent);
  }
  function tint(){
    const pal=meters.palettes[style.palette];
    root.style.setProperty('--vbg0',pal.bg[0]);root.style.setProperty('--vbg1',pal.bg[1]);
    root.style.setProperty('--vaccent',pal.accent);
  }
  // Apply a style to the canvases. Resizing history keeps the newest rows.
  function applyStyle(next){
    const previous=style;
    style=meters.use(next);tint();
    if(previous.meter!==style.meter||previous.offset!==style.offset||previous.x8offset!==style.x8offset)
      resetMeters();
    meterLayout();
    if(style.rows!==rows){
      rows=style.rows;
      if(history)history=history.slice(0,rows).concat(Array.from({length:Math.max(0,rows-history.length)},floor));
      if(eq&&curves)loadModel();
      update();
    }
    lastNeedle=0;syncSheet();paint();
  }
  function change(patch){applyStyle({...style,theme:'custom',...patch});saveStyle();}
  function openSheet(){
    const box=$('visSheet');
    if(!box.firstChild)box.innerHTML=sheetHtml();
    box.hidden=false;sheet=true;root.dataset.sheet='1';
    $('visLook').setAttribute('aria-expanded','true');
    syncSheet();
    box.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.id==='visStyleDone')return closeSheet();
      if(b.id==='visStyleReset'){applyStyle(meters.preset('classic'));saveStyle();return;}
      if(b.dataset.theme){applyStyle(meters.preset(b.dataset.theme));saveStyle();}
      else if(b.dataset.palette)change({palette:b.dataset.palette});
      else if(b.dataset.choice)change({[b.dataset.choice]:b.dataset.value});
    };
    box.oninput=e=>{
      const k=e.target.dataset.param;if(k)change({[k]:Number(e.target.value)});
    };
    box.onchange=e=>{
      const k=e.target.dataset.toggle;if(k)change({[k]:e.target.checked});
    };
    box.querySelector('[aria-pressed=true],button').focus({preventScroll:true});
    paint();
  }
  function closeSheet(){
    if(!sheet)return false;
    $('visSheet').hidden=true;sheet=false;root.dataset.sheet='';
    $('visLook').setAttribute('aria-expanded','false');$('visLook').focus({preventScroll:true});
    paint();return true;
  }
  function open(){
    if(!root.hidden||main.inert)return;
    dial.cancel();main.inert=true;$('tabs').inert=true;document.body.classList.add('modalOpen');
    if(dock){
      // A volume readback may have invalidated the X8 preset since pinning.
      const chosen=$('visPreset').selectedIndex;
      restore();root.hidden=false;lastRead=0;profiles();
      if(chosen>=0&&chosen<window.X8Profiles.length)$('visPreset').selectedIndex=chosen;
      graph(eq);
      $('visClose').focus({preventScroll:true});
      return;
    }
    style=loadStyle();rows=style.rows;sheet=false;
    root.hidden=false;template();tint();pair=root.querySelector('.visPair');meterLayout();profiles();focus='';root.dataset.focus='';root.dataset.sheet='';eq=false;
    $('visClose').onclick=()=>close();
    $('visRack').onclick=openRack;
    $('visLook').onclick=()=>sheet?closeSheet():openSheet();
    $('visPin').onclick=pin;
    $('visOther').onclick=()=>{
      if(source==='demo'){paused=!paused;update();paint();}
      else showDemo();
      animate();
    };
    $('visStart').onclick=e=>{
      if(!e.isTrusted)return;
      if(source==='phone'){stopAudio();source='off';status='stopped';clear();update();paint();}
      else if(source==='explain')begin();
      else{source='explain';status='explain';clear();update();paint();}
      animate();
    };
    $('visExpand').onclick=()=>expand('graph');
    $('visWide').onclick=()=>expand('meters');
    $('visPreset').onchange=()=>graph(true);
    $('visEQ').onclick=()=>graph(true);
    $('visSpectrum').onclick=()=>graph(false);
    $('visReset').onclick=()=>rotate(.32,0);
    const plot=$('visPlot');
    plot.onpointerdown=e=>{
      if(e.button||!e.isPrimary)return;
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,...view};plot.setPointerCapture(e.pointerId);
    };
    plot.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      rotate(drag.yaw+3*(e.clientX-drag.x)/plot.clientWidth,drag.pitch+2*(drag.y-e.clientY)/plot.clientHeight);
    };
    plot.onpointercancel=plot.onlostpointercapture=plot.onpointerup=()=>{drag=null;};
    plot.onkeydown=e=>{
      const delta={ArrowRight:[.15,0],ArrowLeft:[-.15,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[e.key];
      if(delta){e.preventDefault();rotate(view.yaw+delta[0],view.pitch+delta[1]);}
    };
    showDemo();animate();$('visClose').focus({preventScroll:true});
  }
  function close(returnFocus=true){
    if(root.hidden&&!dock)return false;
    if(dock){dial.cancel();restore();}
    else{main.inert=false;$('tabs').inert=false;document.body.classList.remove('modalOpen');}
    cancelAnimationFrame(raf);if(source==='phone')stopAudio();
    if(saveTimer){clearTimeout(saveTimer);saveTimer=0;memo=style;try{window.X8?.setVisualStyle?.(JSON.stringify(style));}catch(e){}}
    sheet=false;source='off';drag=null;pair=null;clear();library=null;curves=null;lMeter=rMeter=wMeter=ledMeter=hMeter=null;root.hidden=true;
    root.textContent='';
    if(returnFocus)$('openVis').focus({preventScroll:true});
    return true;
  }
  function back(){
    if(dock)return close();
    if(root.hidden)return false;
    if(closeSheet())return true;
    if(focus){expand('');return true;}
    return close();
  }
  root.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const nodes=[...root.querySelectorAll(sheet?'#visSheet button,#visSheet input':'button,select,[tabindex="0"]')].filter(n=>n.getClientRects().length);
    const i=nodes.indexOf(document.activeElement);
    if(e.shiftKey&&i===0){nodes[nodes.length-1].focus();e.preventDefault();}
    if(!e.shiftKey&&i===nodes.length-1){nodes[0].focus();e.preventDefault();}
  });
  window.addEventListener('resize',()=>{if(!root.hidden||dock)paint();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)undock();
    if(root.hidden)return;
    cancelAnimationFrame(raf);
    if(!document.hidden){if(source==='phone'){poll(performance.now());update();}paint();animate();}
  });
  // Paused audio has no animation loop. Keep the X8 readout current.
  function syncStatus(){
    if(pair&&(style.meter==='hybrid'||style.x8offset)&&
       (paused||source==='off'||source==='explain'))paint(true);
  }
  return {open,close,back,undock,syncStatus};
};
