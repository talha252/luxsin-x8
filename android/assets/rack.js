'use strict';
// The bridge returns instantaneous levels and a spectrum only. Nothing is persisted.
window.X8Rack=(()=>{
  const $=id=>document.getElementById(id);
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const set=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s;};
  const finite=Number.isFinite;
  const db=x=>finite(x)?x.toFixed(1).replace('-','−'):'—';
  const level=x=>x===null||(finite(x)&&x<=24);
  const modes=['momentary','shortTerm','integrated'];
  const paths={
    info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M11 11h1v6m-1 0h3m-2-10v.4',
    stop:'M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1Z',
    aim:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    close:'M5 5l14 14m0-14L5 19',
    demo:'M4 8v8m4-12v16m4-9v2m4-7v12m4-9v6'
  };
  const icon=name=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+
    (paths[name]?'<path d="'+paths[name]+'"/>':'<use href="#'+name+'"/>')+'</svg>';
  const iconBtn=(id,img,title)=>'<button id="'+id+'" aria-label="'+title+'">'+icon(img)+'</button>';
  let root,origin,dialogOrigin,timer=0,started=0,lastTime=0,lastSeq=null;
  let source='off',frame=null,offset=null,clip=false,mode=0,plot='history',sheet='';
  let history=[];
  const isOpen=()=>!!root&&!root.hidden;
  function markup(){
    const labels=[['400 ms',t('Momentary','Anlık')],['3 s',t('Short term','Kısa süre')],[t('Integrated','Tümü'),t('Integrated','Tüm süre')]];
    return '<div class="rkPage"><div class="rkBar">'+iconBtn('rkBack','next',t('Back','Geri'))+
      '<h2 id="rkTitle">'+t('Audio rack','Ses paneli')+'</h2><span id="rkState" role="status"></span>'+
      iconBtn('rkInfo','info',t('Meter guide','Gösterge kılavuzu'))+'</div>'+
      '<div class="rkHero"><div class="rkDial"><canvas id="rkScale" aria-hidden="true"></canvas>'+
      '<div class="rkReading"><span id="rkBig">—</span><span id="rkUnit">LUFS · M</span></div></div>'+
      '<div class="rkModes">'+labels.map(([label,title],i)=>
        '<button data-rk-mode="'+i+'" aria-label="'+title+' LUFS"><span>'+label+'</span><b id="rkLu'+i+'">—</b></button>'
      ).join('')+'</div></div>'+
      '<div class="rkLevels"><div class="rkBars">'+
      ['RMS',t('Peak','Tepe')].map((name,i)=>'<div class="rkLine"><span>'+name+'</span><div class="rkTrack"><i id="rkBar'+i+'"></i></div>'+
        '<span id="rkVal'+i+'">—</span></div>').join('')+
      '<div class="rkRuler"><span>dBFS</span><div>'+['−60','−48','−36','−24','−12','0'].map(k=>'<i>'+k+'</i>').join('')+
      '</div><span id="rkClip" hidden>CLIP</span></div></div>'+
      '<div class="rkValues"><div><span>'+t('True peak','Gerçek tepe')+'</span><b id="rkTP">—</b></div>'+
      '<div><span>'+t('Max','Maks.')+' · dBTP</span><b id="rkMax">—</b></div>'+
      '<button id="rkCal" aria-haspopup="dialog"><span>'+icon('aim')+'dB(A)</span><b id="rkRoom"></b></button></div></div>'+
      '<div class="rkPlot"><div class="rkPlotBar"><button id="rkHistory">'+t('History','Geçmiş')+'</button>'+
      '<button id="rkSpectrum">'+t('Spectrum','Spektrum')+'</button><span id="rkPlotUnit"></span><span id="rkTime"></span></div>'+
      '<div class="rkChart"><canvas id="rkGraph" role="img"></canvas></div></div>'+
      '<div class="rkControls"><div id="rkMsg" role="status"></div><div class="rkButtons">'+
      '<button id="rkDemo">'+icon('demo')+'Demo</button>'+iconBtn('rkReset','refresh',t('Reset measurements','Ölçümleri sıfırla'))+
      '<button id="rkStart"></button></div></div></div>'+
      '<div id="rkSheet" hidden><div class="rkDialog" role="dialog" aria-labelledby="rkDialogTitle" aria-modal="true"></div></div>';
  }

  // Rendering stays at the native meter rate. Only the two canvases redraw.
  function canvas(id){
    const c=$(id),{width:w,height:h}=c.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);
    if(w<10||h<10)return null;
    const W=Math.round(w*d),H=Math.round(h*d);
    if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
    const g=c.getContext('2d');
    g.setTransform(W/w,0,0,H/h,0,0);
    g.clearRect(0,0,w,h);
    g.shadowBlur=0;g.lineCap='round';g.textAlign='center';g.textBaseline='middle';
    return {g,w,h};
  }
  function scale(value){
    const ctx=canvas('rkScale');if(!ctx)return;
    const {g,w,h}=ctx,r=Math.min(.46*w,h-10),x=w/2,y=(h+r)/2;
    const angle=i=>Math.PI*(1.035+i*.93/72);
    const line=(a,b,k,c,size)=>{
      g.beginPath();g.strokeStyle=c;g.lineWidth=size;
      g.moveTo(x+Math.cos(k)*a,y+Math.sin(k)*a);
      g.lineTo(x+Math.cos(k)*b,y+Math.sin(k)*b);g.stroke();
    };
    g.font='500 '+clamp(r*.08,9,14)+'px monospace';
    const lit=finite(value)?clamp(value+72,0,72):-1;
    for(let i=0;i<=72;i++){
      const k=angle(i),color=i>69?'#ff907e':i>=60?'#f9bf74':'#81e7c3';
      line(r*.923,r,k,i<=lit?color:'#303b40',Math.max(1.4,r*.022));
      if(i%3===0)line(r*.86,r*.88,k,i%12?'#657176':'#c8d5d3',i%12?1:1.5);
      if(i%12===0){
        g.fillStyle=i===72?'#f59e8a':'#a9b7bb';
        g.fillText(String(i-72),x+Math.cos(k)*r*.778,y+Math.sin(k)*r*.778);
      }
    }
    if(lit>=0){
      g.shadowColor='#e5fffa';g.shadowBlur=7;
      line(r*.917,r*1.03,angle(lit),'#fff',3);
    }
    const reading=root.querySelector('.rkReading');
    reading.style.top=(y-.33*r)+'px';
    reading.style.fontSize=clamp(r*(db(value).length>5?.28:.35),22,86)+'px';
  }
  function graph(){
    const ctx=canvas('rkGraph');if(!ctx)return;
    const {g,w,h}=ctx,fft=plot==='spectrum';
    const top=8,left=27,right=w-5,bottom=h-20;
    if(bottom<=top)return;
    const width=right-left,height=bottom-top,floor=fft?-96:-72;
    const y=v=>top+height*clamp(v/floor,0,1);
    const grid=(x,a,X,b,color)=>{
      g.beginPath();g.moveTo(x,a);g.lineTo(X,b);g.strokeStyle=color;g.lineWidth=1;g.stroke();
    };
    g.font='10px monospace';g.fillStyle='#9faeb2';
    const n=height<74?2:4;
    for(let i=0;i<=n;i++){
      const v=i*floor/n,Y=y(v);
      g.textAlign='right';g.fillText(String(v),left-6,Y);
      grid(left,Y,right,Y,'#2b353a');
    }
    const ticks=fft?['30','100','500','2k','16k Hz']:['−30s','−20s','−10s',t('Now','Şimdi')];
    ticks.forEach((b,i)=>{
      const f=i===0?0:i===ticks.length-1?1:fft?Math.log([0,100,500,2000][i]/30)/Math.log(16000/30):i/(ticks.length-1);
      const x=left+f*width;
      g.textAlign=i===0?'left':f===1?'right':'center';
      g.fillText(b,x,bottom+12);grid(x,top,x,bottom,'#253034');
    });
    if(!frame)return;
    const gradient=g.createLinearGradient(0,top,0,bottom);
    if(fft){
      gradient.addColorStop(0,'#ffc278');gradient.addColorStop(.28,'#91ecc6');gradient.addColorStop(1,'#2c776c');
      g.fillStyle=gradient;
      const step=width/72;
      frame.bands.forEach((b,i)=>{
        const Y=y(b);
        g.fillRect(left+i*step,Y,Math.max(1,step*.72),bottom-Y);
      });
    }else{
      gradient.addColorStop(0,'#7ff8c770');gradient.addColorStop(1,'#7ff8c704');
      let prev=null;
      for(const p of history){
        const X=right-(frame.seconds-p.seconds)*width/30;
        if(!finite(p.lu)){prev=null;continue;}
        const Y=y(p.lu);
        if(prev&&p.seconds-prev.seconds<.55){
          g.beginPath();g.moveTo(prev.x,bottom);g.lineTo(prev.x,prev.y);
          g.lineTo(X,Y);g.lineTo(X,bottom);g.closePath();
          g.fillStyle=gradient;g.fill();
          grid(prev.x,prev.y,X,Y,'#8be3c6');
        }
        prev={x:X,y:Y,seconds:p.seconds};
      }
      if(prev){
        g.fillStyle='#c6ffec';g.beginPath();g.arc(prev.x,prev.y,3,0,Math.PI*2);g.fill();
      }
    }
  }
  function chart(name){
    plot=name;
    const fft=name==='spectrum';
    $('rkHistory').setAttribute('aria-pressed',!fft);$('rkSpectrum').setAttribute('aria-pressed',fft);
    set('rkPlotUnit',fft?'dBFS':'LUFS · M');
    $('rkGraph').setAttribute('aria-label',fft?
      t('Spectrum, dBFS from 30 Hz to 16 kHz','Spektrum, 30 Hz ile 16 kHz arasında dBFS'):
      t('Momentary LUFS, last 30 seconds','Anlık LUFS, son 30 saniye'));
    graph();
  }
  function showLoudness(){
    const v=frame?.[modes[mode]];
    set('rkBig',db(v));scale(v);
  }
  function select(i){
    mode=i;
    root.querySelectorAll('[data-rk-mode]').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    set('rkUnit','LUFS · '+['M','S','I'][i]);showLoudness();
  }
  function draw(){
    showLoudness();
    modes.forEach((k,i)=>set('rkLu'+i,db(frame?.[k])));
    ['rms','peak'].forEach((key,i)=>{
      const v=frame?.[key];set('rkVal'+i,db(v));
      $('rkBar'+i).style.width=(finite(v)?100*clamp(-v/60,0,1):100)+'%';
    });
    $('rkClip').hidden=!clip;
    set('rkTP',db(frame?.truePeak));set('rkMax',db(frame?.peakHold));
    $('rkMax').classList.toggle('warning',finite(frame?.peakHold)&&frame.peakHold>=0);
    const calibrated=finite(offset);
    set('rkRoom',calibrated?(finite(frame?.aWeighted)?'≈'+db(frame.aWeighted+offset):'—'):t('Calibrate','Kalibre et'));
    $('rkCal').classList.toggle('rkSet',calibrated);
    const seconds=Math.floor(frame?.seconds||0);
    const elapsed=[Math.floor(seconds/60),seconds%60].map(i=>String(i).padStart(2,'0')).join(':');
    set('rkTime',elapsed);
    graph();
    if(sheet==='cal')calibration();
  }
  function clear(){
    frame=null;history=[];clip=false;lastSeq=null;
    started=lastTime=performance.now();
    draw();
  }
  function accept(f){
    for(const key of [...modes,'rms','peak','truePeak','peakHold','aWeighted','calibration']){
      if(f[key]<-180)f[key]=null;
    }
    frame=f;clip=clip||f.clip;
    history.push({seconds:f.seconds,lu:f.momentary});
    while(history.length>310||history[0].seconds<f.seconds-30)history.shift();
  }
  // Deterministic silent preview. Demo data never enter a measurement session.
  function demoLU(x){return -26+5*Math.sin(.92*x)+3*Math.cos(1.8*x)+1.8*Math.sin(5*x)+2*Math.sin(14*x);}
  function demoFrame(x){
    const m=demoLU(x);
    return {seconds:x,rms:m-2,peak:m+7.2,truePeak:m+7.7,peakHold:-6.1,
      momentary:m,shortTerm:-26+3.1*Math.sin(.92*x-1.4),integrated:-24.8,
      bands:Array.from({length:72},(_,i)=>clamp(-30-i*.6+(m+24)*.8+
        8*Math.sin(.25*i+x*.8)+5*Math.cos(.95*i-x*2)+2.5*Math.sin(i*5+x*6)-.4*Math.max(0,12-i)**2,-93,-7))};
  }
  function demo(prefill){
    stop();source='demo';status('demo');clear();
    const initial=prefill?30:0;
    for(let i=0;i<=initial*10;i++)accept(demoFrame(i/10));
    draw();
    timer=setInterval(()=>{accept(demoFrame(initial+(performance.now()-started)/1000));draw();},120);
  }
  const errors={
    denied:['Allow microphone access in Android settings.','Android ayarlarında mikrofon izni ver.'],
    blocked:['Microphone unavailable. Check Android microphone access.','Mikrofon kullanılamıyor. Android mikrofon erişimini kontrol et.'],
    failed:['Could not start the phone microphone. Try again.','Telefon mikrofonu başlatılamadı. Tekrar dene.'],
    interrupted:['Microphone interrupted. Start a new session.','Mikrofon kesildi. Yeni bir oturum başlat.']
  };
  function status(state){
    const mic=source==='mic',sample=source==='demo',live=state==='running';
    root.dataset.state=state;
    set('rkState',sample?'Demo':live?t('Mic on','Mikrofon açık'):mic?t('Starting…','Açılıyor…'):t('Mic off','Mikrofon kapalı'));
    set('rkMsg',errors[state]?t(...errors[state]):'');
    $('rkDemo').setAttribute('aria-pressed',sample);
    $('rkReset').disabled=!live&&!sample;
    $('rkCal').disabled=!live;
    $('rkStart').innerHTML=mic?icon('stop')+t('Stop mic','Durdur'):icon('voice')+t('Start mic','Mikrofonu aç');
    $('rkStart').classList.toggle('rkActive',mic);
  }
  function stop(reason='stopped'){
    if(!isOpen())return;
    clearInterval(timer);timer=0;
    if(source==='mic')try{window.X8Mic.stop();}catch(e){}
    source='off';offset=null;
    if(sheet==='cal')dismiss();
    status(Object.prototype.hasOwnProperty.call(errors,reason)?reason:'stopped');clear();
  }
  function valid(f){
    return f&&['mic','unprocessed','voice'].includes(f.source)&&f.rate===48000&&f.channels===1&&finite(f.seconds)&&f.seconds>=0&&
      [...modes,'peak','rms','truePeak','peakHold','aWeighted','calibration'].every(k=>level(f[k]))&&
      Array.isArray(f.bands)&&f.bands.length===72&&f.bands.every(finite)&&typeof f.clip==='boolean';
  }
  function poll(){
    if(source!=='mic'||!isOpen())return;
    if(document.hidden)return stop();
    try{
      const x=JSON.parse(window.X8Mic.state()),now=performance.now();
      if(['asking','starting'].includes(x.status)){
        if(frame||now-started>60000)return stop('interrupted');
        lastTime=now;return;
      }
      if(x.status!=='running')return stop(x.status);
      if(!x.frame||lastSeq===x.seq){
        if(now-lastTime>1800)stop('interrupted');
        return;
      }
      if(!valid(x.frame)||!Number.isSafeInteger(x.seq))return stop('failed');
      if(frame&&(x.frame.seconds<frame.seconds||x.frame.source!==frame.source))return stop('interrupted');
      if(!frame)status('running');
      lastTime=now;lastSeq=x.seq;accept(x.frame);draw();
    }catch(e){stop('failed');}
  }
  function start(){
    if(document.hidden||!isOpen())return;
    stop();source='mic';status('starting');
    try{
      if(!window.X8Mic.start())return stop('failed');
      timer=setInterval(poll,100);
    }catch(e){stop('failed');}
  }
  function reset(){
    if(source==='demo')return demo(false);
    if(source!=='mic')return;
    try{
      if(!window.X8Mic.reset())return stop('interrupted');
      clear();status('starting');
    }catch(e){stop('interrupted');}
  }

  function reference(){
    const s=$('rkRef').value.trim();
    if(!/^\d{1,3}([.,]\d{1,2})?$/.test(s))return null;
    const n=Number(s.replace(',','.'));
    return n>=20&&n<=120?n:null;
  }
  function calibration(){
    const stable=finite(frame?.calibration);
    set('rkStable',stable?t('Steady','Sabit')+' · '+db(frame.calibration)+' dBFS (A)':
      t('Waiting for 3 seconds of steady sound…','3 saniye sabit ses bekleniyor…'));
    $('rkStable').classList.toggle('rkReady',stable);
    $('rkApply').disabled=!stable||reference()===null;
  }
  function openDialog(kind){
    if(kind==='cal'&&(!frame||source!=='mic'))return;
    sheet=kind;dialogOrigin=document.activeElement;
    const box=root.querySelector('.rkDialog');
    box.innerHTML='<div class="rkDialogTop"><h2 id="rkDialogTitle">'+(kind==='cal'?
      t('Calibrate room level','Oda seviyesini kalibre et'):t('Meter guide','Gösterge kılavuzu'))+
      '</h2>'+iconBtn('rkDismiss','close',t('Close','Kapat'))+'</div>'+
      (kind==='cal'?
       '<p>'+t('Place an SPL meter next to your phone. Use a steady sound and enter the A-weighted reading.',
       'Ses ölçeri telefonun yanına koy. Sabit bir sesle ölçüm yap ve A ağırlıklı değeri gir.')+
       '</p><label for="rkRef">'+t('Reference meter · dB(A)','Referans ölçer · dB(A)')+'</label>'+
       '<input id="rkRef" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="20 – 120">'+
       '<div id="rkStable"></div><p>'+t('Approximate room level for this session only. Keep the phone and mic position fixed.',
       'Bu oturum için tahmini oda seviyesi. Telefonu ve mikrofonu sabit tut.')+'</p>'+
       '<div class="rkChoices"><button id="rkClear" '+(finite(offset)?'':'hidden')+'>'+t('Remove','Kaldır')+'</button>'+
       '<button id="rkApply">'+t('Calibrate','Kalibre et')+'</button></div>':
       '<p>'+t('Demo is simulated. Start mic uses the phone microphone while the rack is open. No audio is stored or sent.',
       'Demo örnek veriler gösterir. Mikrofonu açınca panel açıkken telefonun mikrofonu kullanılır. Ses kaydedilmez veya gönderilmez.')+'</p>'+
       '<p><b>LUFS</b> · '+t('Loudness of the microphone signal over 400 ms, 3 seconds or the whole session. History shows the last 30 seconds of 400 ms readings.',
         'Mikrofon sinyalinin 400 ms, 3 saniye veya oturum boyunca algılanan seviyesi. Geçmişte son 30 saniyenin 400 ms ölçümleri görünür.')+'</p>'+
       '<p><b>dBFS</b> · '+t('RMS and sample peak. CLIP stays lit after an overloaded sample. Reset clears the meters.',
       'RMS ve örnek tepesi. Sinyal sınıra ulaşırsa CLIP yanar. Sıfırlama, göstergeleri temizler.')+'</p>'+
       '<p><b>dBTP</b> · '+t('Estimated true peak and highest true peak since reset.','Tahmini gerçek tepe ve sıfırlamadan bu yana en yüksek değeri.')+'</p>'+
       '<p><b>dB(A)</b> · '+t('Calibrate with a reference sound level meter to estimate room level. Phone processing can affect accuracy.',
       'Oda seviyesini tahmin etmek için referans ses ölçerle kalibre et. Telefonun ses işlemesi doğruluğu etkileyebilir.')+'</p>');
    $('rkSheet').hidden=false;
    root.querySelector('.rkPage').inert=true;
    $('rkDismiss').onclick=dismiss;
    if(kind==='cal'){
      $('rkRef').oninput=calibration;
      $('rkApply').onclick=()=>{
        const ref=reference();
        poll();
        if(sheet!=='cal'||ref===null||!finite(frame?.calibration))return;
        offset=ref-frame.calibration;
        dismiss();draw();
      };
      $('rkClear').onclick=()=>{offset=null;dismiss();draw();};
      calibration();
    }
    box.scrollTop=0;
    $('rkDismiss').focus({preventScroll:true});
  }
  function dismiss(){
    if(!sheet)return;
    sheet='';$('rkSheet').hidden=true;root.querySelector('.rkDialog').textContent='';
    root.querySelector('.rkPage').inert=false;
    dialogOrigin?.focus({preventScroll:true});dialogOrigin=null;
  }
  function focusTrap(e){
    if(e.key!=='Tab')return;
    const buttons=Array.from(root.querySelector(sheet?'.rkDialog':'.rkPage')
      .querySelectorAll('button:enabled,input:enabled')).filter(b=>b.getClientRects().length);
    const i=buttons.indexOf(document.activeElement);
    if(i<0||i===0&&e.shiftKey||i===buttons.length-1&&!e.shiftKey){
      buttons[e.shiftKey?buttons.length-1:0].focus();e.preventDefault();
    }
  }
  function open(){
    if(isOpen()||document.hidden||document.querySelector('main').inert)return;
    origin=document.activeElement;
    if(!root){
      root=document.createElement('section');root.id='audioRack';root.hidden=true;
      root.setAttribute('translate','no');root.setAttribute('role','dialog');
      root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','rkTitle');
      root.addEventListener('keydown',focusTrap);
      document.body.appendChild(root);
    }
    document.body.classList.add('modalOpen');
    $('tabs').inert=document.querySelector('main').inert=true;
    root.innerHTML=markup();root.hidden=false;
    $('rkBack').onclick=close;
    $('rkInfo').onclick=()=>openDialog('info');
    $('rkSheet').onclick=e=>{if(e.target===$('rkSheet'))dismiss();};
    $('rkDemo').onclick=()=>{if(source!=='demo')demo(true);};
    $('rkReset').onclick=reset;
    $('rkCal').onclick=()=>openDialog('cal');
    $('rkStart').onclick=e=>{
      if(source==='mic')stop();
      else if(e.isTrusted&&!sheet)start();
    };
    $('rkHistory').onclick=()=>chart('history');
    $('rkSpectrum').onclick=()=>chart('spectrum');
    root.querySelectorAll('[data-rk-mode]').forEach((b,i)=>b.onclick=()=>select(i));
    select(0);chart('history');demo(true);
    $('rkBack').focus({preventScroll:true});
  }
  function close(){
    if(!isOpen())return false;
    dismiss();stop();
    root.hidden=true;root.textContent='';
    document.body.classList.remove('modalOpen');
    $('tabs').inert=document.querySelector('main').inert=false;
    if(origin?.isConnected)origin.focus({preventScroll:true});
    origin=null;
    return true;
  }
  function back(){
    if(!isOpen())return false;
    if(sheet)dismiss();else close();
    return true;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',()=>stop());
  window.addEventListener('resize',()=>{if(isOpen())draw();});
  return Object.freeze({open,close,back,stop,isOpen});
})();
