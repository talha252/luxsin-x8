'use strict';
// One reviewed setting per gesture. Android independently checks the route,
// identity, capabilities, value, prior snapshot and confirmation requirement.
(function(w){
  const t=(en,tr)=>w.X8Locale.get()==='tr'?tr:en;
  const onOff=()=>[t('Off','Kapalı'),t('On','Açık')];
  const groups={
    color:['color_enable','color_bass_gain','color_mid_gain','color_treble_gain'],
    loudness:['loudness_enable','loudness_bass_gain','loudness_treble_gain','loudness_threshold_gain'],
    width:['width_enable','width_value'],crossfeed:['crossfeed_enable','crossfeed_value'],
    effect:['effect_enable','effect_value'],processing:['dsp_enable','audio_enable','peqEnable','balance'],
    input:['input'],bluetooth:['bt_next','bt_play'],
    display:['screenLight','buttonLight','knob_breathlight'],led:['led_enable','led_red','led_green','led_blue'],
    meter:['vu','vuSensor'],system:['screenOff','autoHome','sleep','language'],
    dac:['pcm','dreMode','soundStep'],routing:['output','dacGain','dacImpedance','dacVolumeDirect','xlr'],
    digital:['uac_ver','hdmiType','hdmimutepolar'],startup:['buttonShort','bootSound','power']
  };
  const panes={
    audio:['color','loudness','width','crossfeed','effect','processing'],
    input:['input','bluetooth'],display:['display','led','meter','system'],
    advanced:['dac','routing','digital','startup']
  };
  const groupOf=k=>Object.keys(groups).find(g=>groups[g].includes(k));
  const paneOf=k=>Object.keys(panes).find(p=>panes[p].includes(groupOf(k)));
  const advanced=k=>['routing','digital','startup'].includes(groupOf(k));
  const command=k=>['bt_next','bt_play','power'].includes(k);
  const optional=k=>k==='bootSound'||k==='buttonShort';
  const toggle=k=>k.endsWith('_enable')||k==='peqEnable'||k==='dreMode'||k==='dacImpedance';
  const ranges={
    input:[0,5],output:[0,3],bt_next:[0,1],bt_play:[1,1],language:[0,2],screenLight:[0,2],
    vu:[0,15],sleep:[0,4],screenOff:[0,4],buttonLight:[0,3],buttonShort:[0,2],
    pcm:[0,5],dreMode:[0,1],dacGain:[0,3],xlr:[0,1],soundStep:[0,3],bootSound:[0,10],
    balance:[-150,150],autoHome:[0,3],knob_breathlight:[0,1],dacVolumeDirect:[0,2],dacImpedance:[0,1],
    vuSensor:[-40,40],hdmimutepolar:[0,1],hdmiType:[0,7],power:[0,0],uac_ver:[0,1],
    led_enable:[0,1],led_red:[0,255],led_green:[0,255],led_blue:[0,255],
    dsp_enable:[0,1],audio_enable:[0,1],peqEnable:[0,1],effect_enable:[0,1],effect_value:[0,15],
    color_enable:[0,1],color_bass_gain:[-100,100],color_mid_gain:[-100,100],color_treble_gain:[-100,100],
    loudness_enable:[0,1],loudness_bass_gain:[0,100],loudness_treble_gain:[0,100],loudness_threshold_gain:[-40,0],
    crossfeed_enable:[0,1],crossfeed_value:[0,2],width_enable:[0,1],width_value:[0,100]
  };
  const maxFor=(k,a)=>k==='bootSound'&&a.version<26?6:
    k==='vu'&&Number.isInteger(a.vu_count)?Math.min(15,a.vu_count-1):ranges[k][1];
  const valid=(k,n)=>Object.prototype.hasOwnProperty.call(ranges,k)&&Number.isInteger(n)&&n>=ranges[k][0]&&n<=ranges[k][1];
  const number=n=>String(n).replace('-','−').replace('.',t('.',','));
  const code=n=>t('Code ','Kod ')+n;
  const bt=n=>[t('Disconnected','Bağlı değil'),t('Playing','Çalıyor'),t('Paused','Duraklatıldı')][n]??
    (Number.isInteger(n)?code(n):t('Unknown','Bilinmiyor'));
  const playing=a=>a.input===4&&(a.bt_status===1||a.bt_status===2);
  // IDs follow Luxsin's X8 controller. Preserve raw codes for undocumented labels.
  const options={
    input:()=>['USB-B','USB-C',t('Coaxial','Koaksiyel'),t('Optical','Optik'),'Bluetooth','I²S'],
    output:()=>['XLR','RCA',t('Headphones','Kulaklık'),'XLR + RCA'],
    screenLight:()=>[t('Bright','Parlak'),t('Medium','Orta'),t('Dim','Loş')],
    buttonLight:()=>[onOff()[0],...options.screenLight()],
    knob_breathlight:()=>onOff().reverse(),
    crossfeed_value:()=>['BS2B','Popular','Relax'],
    screenOff:()=>[t('Never','Asla'),'30 s',...([1,3,5].map(n=>n+t(' min',' dk')))],
    autoHome:()=>[t('Never','Asla'),'20 s','40 s','60 s'],
    sleep:()=>[onOff()[0],...[1,5,10,15].map(n=>n+t(' min',' dk'))],
    language:()=>[t('English','İngilizce'),t('Traditional Chinese','Geleneksel Çince'),t('Simplified Chinese','Basitleştirilmiş Çince')],
    pcm:()=>[t('Sharp','Keskin'),t('Slow','Yavaş'),t('Short delay sharp','Az gecikme · Keskin'),
      t('Short delay slow','Az gecikme · Yavaş'),t('De-emphasis','De-emphasis'),t('Non-oversampling','Örnekleme artışı yok')],
    soundStep:()=>[0.5,1,2,3].map(n=>number(n)+' dB'),
    dacGain:()=>[t('Low','Düşük'),t('Medium','Orta'),t('High','Yüksek'),code(3)],
    dacVolumeDirect:()=>[onOff()[0],t('Fixed 0 dB','Sabit 0 dB'),t('Fixed −12 dB','Sabit −12 dB')],
    xlr:()=>[t('Normal','Normal'),t('Reversed','Ters')],
    uac_ver:()=>['UAC 2.0','UAC 1.0'],
    hdmiType:()=>Array.from({length:8},(_,i)=>t('Mode ','Mod ')+(i+1)),
    hdmimutepolar:()=>[t('Mute low','Düşükte sessiz'),t('Mute high','Yüksekte sessiz')],
    buttonShort:()=>[0,1,2].map(code),
    bootSound:()=>[t('Default','Varsayılan'),...Array.from({length:10},(_,i)=>'−'+5*(i+1)+' dB')],
    dsp_enable:()=>['Bypass',t('Active','Etkin')]
  };
  const values=k=>options[k]?.()||(toggle(k)?onOff():null);
  // Order and names follow the X8 firmware (1.0.31.0 and 1.0.34.0).
  const effects=()=>[t('Classical','Klasik'),t('Dance','Dans'),t('Popular','Pop'),'Reggae',t('Live','Canlı'),'Rock',
    t('Soft','Yumuşak'),t('Electronic','Elektronik'),t('Club','Kulüp'),t('Full bass','Tam bas'),
    t('Full treble','Tam tiz'),t('Headphone','Kulaklık'),t('Hall','Salon'),t('Party','Parti'),'Ska','Slow rock'];
  const title=k=>({
    input:t('Input','Giriş'),output:t('Output','Çıkış'),bt_next:t('Skip track','Parça değiştir'),bt_play:t('Play / pause','Çal / duraklat'),
    screenLight:t('Screen brightness','Ekran parlaklığı'),buttonLight:t('Knob light','Düğme ışığı'),
    knob_breathlight:t('Pulse with screen off','Ekran kapalıyken nabız efekti'),
    screenOff:t('Screen off','Ekranı kapat'),autoHome:t('Return home','Ana ekrana dön'),
    language:t('X8 language','X8 dili'),sleep:t('Standby without signal','Sinyal yokken bekleme'),
    led_enable:t('Ambient light','Ortam ışığı'),led_red:t('Red','Kırmızı'),led_green:t('Green','Yeşil'),led_blue:t('Blue','Mavi'),
    vu:t('Meter style','Gösterge stili'),vuSensor:t('VU offset','VU kaydırma'),
    color_enable:t('Tone','Ton'),loudness_enable:'Loudness',crossfeed_enable:'Crossfeed',
    width_enable:t('Stereo width','Stereo genişlik'),width_value:t('Width','Genişlik'),
    crossfeed_value:t('Preset','Profil'),loudness_threshold_gain:t('Threshold','Eşik'),
    color_bass_gain:t('Bass','Bas'),color_mid_gain:t('Midrange','Orta'),color_treble_gain:t('Treble','Tiz'),
    loudness_bass_gain:t('Bass','Bas'),loudness_treble_gain:t('Treble','Tiz'),
    effect_enable:t('Effect','Efekt'),effect_value:t('Preset','Profil'),balance:t('Balance','Denge'),
    dsp_enable:'DSP',audio_enable:t('Audio processing','Ses işleme'),peqEnable:'PEQ',
    pcm:t('PCM filter','PCM filtresi'),dreMode:'DRE',soundStep:t('Knob step','Düğme adımı'),
    dacGain:t('Headphone gain','Kulaklık kazancı'),dacImpedance:t('Auto impedance','Otomatik empedans'),
    dacVolumeDirect:t('Fixed output','Sabit çıkış'),xlr:t('XLR polarity','XLR polaritesi'),
    hdmimutepolar:t('I²S mute polarity','I²S sessiz polaritesi'),hdmiType:t('I²S wiring','I²S bağlantısı'),
    uac_ver:t('USB audio class','USB ses sınıfı'),buttonShort:t('Short press','Kısa basış'),
    bootSound:t('Startup level','Açılış seviyesi'),power:t('Power off X8','X8’i kapat')
  })[k];
  // Short labels are for the grid only. Reviews and screen readers use the
  // complete setting names, with context for repeated Bass and Preset cells.
  const glyphs={
    color_enable:'tone',color_bass_gain:'bass',color_mid_gain:'mid',color_treble_gain:'treble',
    loudness_enable:'loudness',loudness_bass_gain:'bass',loudness_treble_gain:'treble',loudness_threshold_gain:'threshold',
    width_enable:'width',width_value:'width',crossfeed_enable:'crossfeed',crossfeed_value:'layers',
    effect_enable:'effect',effect_value:'layers',dsp_enable:'dsp',audio_enable:'audio',peqEnable:'peq',balance:'balance',
    input:'input',bt_next:'skip',bt_play:'play',screenLight:'light',buttonLight:'ring',knob_breathlight:'pulse',
    led_enable:'led',led_red:'channel',led_green:'channel',led_blue:'channel',vu:'meter',vuSensor:'steps',
    screenOff:'timer',autoHome:'home',sleep:'sleep',language:'language',pcm:'filter',dreMode:'signal',
    soundStep:'dial',output:'output',dacGain:'gain',dacImpedance:'impedance',dacVolumeDirect:'volume',
    xlr:'polarity',uac_ver:'usb',hdmiType:'i2s',hdmimutepolar:'mute',buttonShort:'press',bootSound:'speaker',power:'power'
  };
  const subtitle=k=>({
    width_enable:t('Width','Genişlik'),color_mid_gain:t('Mid','Orta'),audio_enable:t('Audio','Ses'),
    screenLight:t('Screen','Ekran'),buttonLight:t('Knob','Düğme'),knob_breathlight:t('Pulse','Nabız'),
    led_enable:t('Ambient','Ortam'),vu:t('Style','Stil'),vuSensor:t('Offset','Kaydırma'),
    language:t('Language','Dil'),screenOff:t('Screen off','Ekran'),autoHome:t('Home','Ana ekran'),
    sleep:t('Standby','Bekleme'),dacGain:t('Gain','Kazanç'),dacImpedance:t('Auto Ω','Oto Ω'),
    dacVolumeDirect:t('Fixed level','Sabit seviye'),hdmimutepolar:t('I²S mute','I²S sessiz'),
    uac_ver:'USB',power:t('Power off','Kapat'),soundStep:t('Dial step','Adım')
  })[k]||title(k);
  function settingName(k){
    const g=groupOf(k);
    return ['color','loudness','width','crossfeed','effect','led'].includes(g)&&!toggle(k)?
      title(groups[g][0])+' · '+title(k):title(k);
  }
  function show(k,n){
    if(k==='crossfeed_value'&&n===3)return t('Custom','Özel');
    if(!valid(k,n))return '—';
    if(values(k))return values(k)[n];
    if(k==='power')return onOff()[0];
    if(k==='bt_next')return n?t('Next','Sonraki'):t('Previous','Önceki');
    if(k==='bt_play')return title(k);
    if(k==='effect_value')return effects()[n];
    if(k==='vu')return 'VU '+(n+1);
    if(k==='balance'||k==='vuSensor'||(k.endsWith('_gain')&&k!=='loudness_threshold_gain'))
      return (n>0?'+':'')+number((n/(k==='vuSensor'?2:10)).toFixed(1))+' dB';
    return number(n);
  }
  function direct(a){
    const s=String(a.audioFormat||''),m=s.match(/(\d{2,6}(?:[.,]\d+)?)\s*(k?)hz/i);
    return /\bDSD/i.test(s)||!!(m&&Number(m[1].replace(',','.'))*(m[2]?1000:1)>192000);
  }
  function restriction(a,k){
    const g=groupOf(k),hp=a.output===2;
    const incomplete=t('Incomplete X8 status. Refresh to check again.','X8 verileri eksik. Yeniden kontrol et.');
    if(a.device!=='Luxsin-X8'||!Number.isInteger(a.version)||a.version<0||a.version>4294967295||
       !valid('input',a.input)||!Number.isInteger(a.volume)||a.volume<0||a.volume>200||
       !Number.isInteger(a.msgCount)||a.msgCount< -2147483648||a.msgCount>4294967295||!valid('output',a.output))return incomplete;
    if(paneOf(k)==='display'||g==='startup'||k==='soundStep')return '';
    if(!valid('dacGain',a.dacGain))return incomplete;
    if(advanced(k)){
      if(!valid('dacVolumeDirect',a.dacVolumeDirect))return incomplete;
      if(k==='dacGain'||k==='dacImpedance')return hp?'':t('Headphones only','Yalnızca kulaklık');
      if(k==='dacVolumeDirect')return hp?t('Speaker outputs only','Yalnızca hoparlör çıkışları'):'';
      if((!hp||k==='output')&&a.dacVolumeDirect!==0)return t('Turn off fixed output first.','Önce sabit çıkışı kapat.');
      return '';
    }
    if(!hp&&!(a.output===0&&a.dacVolumeDirect===0))
      return t('Use headphones or XLR with fixed output off.','Kulaklık veya değişken seviyeli XLR kullan.');
    if(g==='input'||k==='balance'||k==='dsp_enable'||k==='dreMode'||k==='peqEnable')return '';
    if(g==='bluetooth')return playing(a)?'':t('Select a connected Bluetooth source.','Bağlı bir Bluetooth kaynağı seç.');
    if(k==='pcm')return /\bDSD/i.test(a.audioFormat||'')?t('PCM required','PCM gerekli'):'';
    if(k==='audio_enable')return a.dsp_enable===1?'':t('Activate DSP first.','Önce DSP’yi etkinleştir.');
    if(g==='crossfeed'&&!hp)return t('Headphones only','Yalnızca kulaklık');
    if(a.dsp_enable!==1||a.audio_enable!==1||direct(a))
      return t('Check bypass and both DSP switches. Use PCM up to 192 kHz.','Bypass ve iki DSP anahtarını kontrol et. En fazla 192 kHz PCM kullan.');
    return '';
  }
  function allowed(a,k,n){
    if(!a||!valid(k,n)||n>maxFor(k,a)||restriction(a,k))return false;
    if(k==='vu'&&a.vu_count!==undefined&&(!Number.isInteger(a.vu_count)||a.vu_count>16))return false;
    if(command(k))return true;
    if(optional(k)&&a[k]===undefined)return true;
    if(!valid(k,a[k])||a[k]===n||(k==='peqEnable'&&n!==0))return false;
    const g=groupOf(k);
    if(!['color','loudness','width','crossfeed','effect'].includes(g))return true;
    const keys=groups[g];
    return valid(keys[0],a[keys[0]])&&(!(toggle(k)&&n===1)||keys.every(x=>valid(x,a[x])));
  }
  function matches(before,after,key){
    if(!before||!after)return false;
    const formatChange=['input','output','uac_ver','hdmiType','hdmimutepolar'].includes(key);
    return [...new Set([...Object.keys(before),...Object.keys(after)])].every(k=>
      k==='bt_status'||(key&&k==='msgCount')||(formatChange&&k==='audioFormat')||before[k]===after[k]);
  }
  function stillCurrent(d,a){
    return matches(d.before,a)&&(groupOf(d.key)!=='bluetooth'||d.before.bt_status===a.bt_status);
  }

  function caution(k,n,a){
    switch(k){
      case 'output':return t('Pause playback and lower the destination level first. The new output can become live immediately.',
        'Önce müziği durdur ve hedef ses seviyesini düşür. Yeni çıkış hemen ses verebilir.');
      case 'dacVolumeDirect':return n===0?
        t('Lower the amplifier level before returning volume control to the X8.','Ses kontrolünü X8’e geri vermeden önce amfi sesini kıs.'):
        t('Fixed output bypasses the volume dial. Turn down the external amplifier and mute powered speakers first. This can be very loud.',
          'Sabit çıkış ses düğmesini devre dışı bırakır. Önce harici amfiyi kıs ve aktif hoparlörleri sessize al. Ses çok yüksek olabilir.');
      case 'dacGain':case 'dacImpedance':return t('Pause playback, take off headphones and lower the level. This may change headphone loudness.',
        'Çalmayı durdur, kulaklığı çıkar ve sesi kıs. Kulaklık ses seviyesi değişebilir.');
      case 'hdmiType':case 'hdmimutepolar':return t('Mute downstream equipment before changing I²S wiring or mute polarity. A mismatch can cause noise.',
        'I²S bağlantısını veya sessiz polaritesini değiştirmeden önce ses sistemini sessize al. Uyumsuzluk gürültüye yol açabilir.');
      case 'uac_ver':return t('USB audio may disconnect. Pause playback and reconnect the USB source if necessary.',
        'USB ses bağlantısı kesilebilir. Çalmayı durdur ve gerekirse USB kaynağını tekrar bağla.');
      case 'xlr':return t('Pause playback before reversing both XLR channels’ polarity. Match the connected equipment.',
        'XLR kanallarının polaritesini değiştirmeden önce çalmayı durdur. Bağlı ekipmana uygun değeri seç.');
      case 'power':return t('The X8 will shut down and playback will stop. You may need its front panel or remote to turn it on again.',
        'X8 kapanacak ve müzik duracak. Yeniden açmak için ön panel veya kumanda gerekebilir.');
      case 'bootSound':return t('This changes startup volume. Lower the external amplifier level before the next start.',
        'Açılış ses seviyesi değişir. Sonraki açılıştan önce harici amfinin sesini kıs.');
      case 'buttonShort':return t('Changes the short press on the X8. Luxsin does not label these codes. Verify the code for your firmware first.',
        'X8’in kısa basış işlevi değişir. Luxsin kodların anlamını belirtmiyor. Önce cihaz yazılımındaki kodu kontrol et.');
      case 'input':return t('The new source may already be playing. Check its level first.','Yeni kaynak çalıyor olabilir. Önce ses seviyesini kontrol et.');
      case 'bt_next':case 'bt_play':return t('Playback may start immediately. Check the Bluetooth source for the result.',
        'Çalma hemen başlayabilir. Sonucu Bluetooth kaynağından kontrol et.');
      case 'language':return t('Changes the X8 display language. The app keeps its current language.',
        'X8 ekranının dili değişir. Uygulamanın dili aynı kalır.');
      case 'sleep':return t('Sets the standby timer for periods without a signal.','Sinyal olmadığında beklemeye geçiş süresini belirler.');
      case 'vuSensor':return t('Adjusts the meter reading only.','Yalnızca göstergedeki değeri değiştirir.');
      case 'soundStep':return t('This sets the physical knob step on the X8.','Bu ayar X8’in fiziksel ses düğmesini etkiler.');
      case 'loudness_threshold_gain':return t('Threshold is the raw X8 value.','Eşik, X8’in ham değeridir.');
      case 'peqEnable':return t('Bypassing PEQ can change the level. Enable it again from EQ presets.',
        'PEQ kapatıldığında ses seviyesi değişebilir. EQ profillerinden yeniden açabilirsin.');
    }
    if(paneOf(k)==='display')return '';
    if(!toggle(k)&&a[groups[groupOf(k)][0]]===0&&paneOf(k)==='audio'&&k!=='balance')
      return t('This setting is stored while the effect is off.','Efekt kapalı kalır. Bu değer kaydedilir.');
    return t('This can change the listening level.','Dinleme seviyesi değişebilir.');
  }
  function controls({$,ui,icon}){
    const {svg,button}=w.X8Icons;
    const panel=document.createElement('dialog');
    panel.id='controls';panel.setAttribute('translate','no');panel.setAttribute('aria-labelledby','controlTitle');
    document.body.append(panel);
    let owner,tab,draft,timer,stamp,notice='',lastAction='',pressed=null,issued=null,undo=null,scroll=0;
    const live=v=>v.demo||(v.live&&!document.hidden&&Date.now()>=v.checked&&Date.now()-v.checked<4500&&
      Date.now()>=v.observed&&Date.now()-v.observed<30000);
    const canStart=()=>live(owner)&&owner.controlAction!=='sending';
    function review(key,value,before){
      if(!draft)scroll=$('controlContent').scrollTop;
      draft={key,value,before:{...before},armed:0};
      notice='';stamp=pressed=null;render();
    }
    function open(pane){
      if(panel.open||!ui.view().state)return;
      owner=ui.view();tab=pane;scroll=0;draft=issued=undo=stamp=null;notice='';lastAction=owner.controlAction;
      if(lastAction==='unconfirmed')notice=t('Last change unconfirmed. Check the X8.','Son değişiklik doğrulanamadı. X8’i kontrol et.');
      panel.lang=w.X8Locale.get();
      const done=t('Done','Bitti');
      panel.innerHTML='<div class="row"><h2 id="controlTitle">'+svg('sliders')+t('X8 controls','X8 ayarları')+
        '</h2><button id="controlDone" aria-label="'+done+'" title="'+done+'">'+svg('close')+'</button></div>'+
        '<div class="controlTabs">'+[['audio',t('Audio','Ses')],['input',t('Input','Giriş')],
        ['display',t('Display','Ekran')],['advanced',t('Advanced','Gelişmiş')]]
        .map(([key,label])=>'<button data-pane="'+key+'" aria-controls="controlContent">'+button(key,label)+'</button>').join('')+'</div>'+
        '<div id="controlContent"></div><div id="controlActions" class="ctlActions" hidden></div>'+
        '<div class="controlBottom"><div id="controlStatus" role="status"></div>'+
        '<button id="controlUndo" hidden>'+button('undo',t('Undo','Geri al'))+'</button>'+
        '<button id="controlRefresh" aria-label="'+t('Refresh','Yenile')+'">'+icon('refresh')+'</button></div>';
      render();panel.showModal();timer=setInterval(render,300);
    }
    function close(){
      if(!panel.open)return false;
      clearInterval(timer);owner=draft=pressed=issued=undo=stamp=null;
      ui.clearBluetooth?.();
      panel.close();panel.textContent='';return true;
    }
    panel.oncancel=e=>{e.preventDefault();close();};
    const section=(label,body,note='',kind='')=>'<section class="ctlSet '+kind+'">'+(label?'<h3>'+label+'</h3>':'')+
      body+(note?'<p>'+note+'</p>':'')+'</section>';
    function item(a,k,style=''){
      const next=k==='power'?0:a[k]===ranges[k][0]?a[k]+1:ranges[k][0];
      const enabled=allowed(a,k,next)&&canStart();
      const value=optional(k)&&a[k]===undefined?t('Set…','Ayarla…'):k==='power'?'':show(k,a[k]);
      const active=(toggle(k)&&a[k]===1)||(k==='knob_breathlight'&&a[k]===0);
      const full=settingName(k),label=full+(value?' · '+value:'');
      return '<button class="ctlItem '+style+(active?' ctlOn':'')+'" data-edit="'+k+'" title="'+full+
        '" aria-label="'+label+'" '+(enabled?'':'disabled')+'>'+svg(glyphs[k])+
        '<span>'+subtitle(k)+'</span>'+(value?'<b>'+value+'</b>':'')+'</button>';
    }
    const cells=(a,fields)=>'<div class="ctlGrid ctlCount'+fields.length+'">'+fields.map(k=>item(a,k)).join('')+'</div>';
    const items=(a,g)=>cells(a,groups[g]);
    function audio(a){
      const problem=restriction(a,'color_enable');
      const dsp=a.dsp_enable===1&&a.audio_enable===1&&!direct(a);
      const indicators=[[a.output===2?'headphones':'output',show('output',a.output),true],
        ['dsp',dsp?t('DSP on','DSP açık'):t('Check DSP','DSP kontrolü'),dsp],
        ['peq','PEQ '+show('peqEnable',a.peqEnable),a.peqEnable===1]];
      const scene=a.scene_enable===0?onOff()[0]:a.scene_enable===1?
        (Number.isInteger(a.scene_value)?code(a.scene_value):onOff()[1]):'—';
      return '<div class="ctlTags">'+indicators.map(([id,label,active])=>'<div class="'+(active?'':'ctlInactive')+'">'+
        button(id,label)+'</div>').join('')+'</div>'+
        (problem?'<p class="ctlWarn">'+problem+'</p>':'')+
        '<div class="ctlAudio">'+['color','loudness','width','crossfeed','effect'].map(g=>{
          const [key,...more]=groups[g],hp=g==='crossfeed'&&a.output!==2;
          const compact=more.length===1;
          return section('',item(a,key,compact?'ctlToggle':'ctlStrip')+(hp||!valid(key,a[key])?'':
            compact?item(a,more[0],'ctlValue'):cells(a,more)),
            hp?restriction(a,key):!valid(key,a[key])?t('Not reported','Veri yok'):
            g==='crossfeed'&&a.crossfeed_value===3?t('Custom settings are read only.','Özel ayarlar salt okunur.'):
            more.some(k=>!valid(k,a[k]))?t('Some values are unavailable. Check Luxsin.','Eksik değerler için Luxsin’i kontrol et.'):'',
            compact?'ctlCompact':'ctlWide');
        }).join('')+'</div>'+
        section(t('Signal path','Sinyal yolu'),items(a,'processing')+
          '<div class="ctlReadonly">'+svg('scene')+t('Scene · Read only','Sahne · Salt okunur')+'<b>'+scene+'</b></div>',
          a.peqEnable===0?t('Turn on PEQ in EQ presets.','PEQ’yu EQ profillerinde açabilirsin.'):'');
    }
    function input(a){
      const problem=restriction(a,'input');
      const player=playing(a)?'<section class="ctlSet" id="ctlNowPlaying">'+
        '<div class="ctlTrack"><div id="controlMetadata"></div><button id="controlTrack">'+
        button(owner.bluetooth?'refresh':'song',owner.bluetooth?t('Update track','Parçayı yenile'):t('Show track','Parçayı göster'))+'</button></div>'+
        '<div class="ctlTransport">'+[['prev',t('Previous','Önceki')],['play',a.bt_status===1?t('Pause','Duraklat'):t('Play','Çal')],
        ['next',t('Next','Sonraki')]].map(([btn,name])=>'<button data-bt="'+btn+'" aria-label="'+name+'" title="'+name+'" '+
          (canStart()&&!restriction(a,'bt_play')?'':'disabled')+'>'+svg(btn==='next'?'skip':btn==='play'&&a.bt_status===1?'pause':btn)+'</button>').join('')+'</div></section>':'';
      return '<div class="ctlSource">'+svg('bluetooth')+'Bluetooth <b class="'+
        (a.bt_status===1||a.bt_status===2?'':'ctlInactive')+'">'+bt(a.bt_status)+'</b></div>'+player+
        (problem?'<p class="ctlWarn">'+problem+'</p>':'')+
        '<div id="ctlInputs">'+options.input().map((name,i)=>'<button data-source="'+i+'" '+
          (allowed(a,'input',i)&&canStart()?'':'disabled')+' aria-pressed="'+(a.input===i)+'">'+
          button(['usb','usb','coax','optical','bluetooth','i2s'][i],name)+'</button>').join('')+'</div>';
    }
    function track(v){
      const target=$('controlMetadata');
      if(!target)return;
      const data=v.bluetooth;
      const rows=data?[data.bt_title,data.bt_artist,data.bt_srcname].filter(Boolean):[];
      if(!rows.length)rows.push(v.bluetoothError?t('Track unavailable','Parçaya ulaşılamadı'):
        data?t('No track information','Parça bilgisi yok'):t('Now playing','Çalan parça'));
      // Track and device labels never become markup or a control snapshot.
      for(const text of rows){
        const node=document.createElement('bdi');
        node.textContent=text;target.append(node);
      }
    }
    const light=(a,k,n)=>['led_red','led_green','led_blue'].map(x=>x===k?n:a[x]);
    function swatch(a,k,n){
      const rgb=light(a,k,n);
      return rgb.every(x=>valid('led_red',x))?'<i class="ctlSwatch" aria-hidden="true" style="background:rgb('+rgb.join(',')+')"></i>':'';
    }
    function display(a){
      const missing=panes.display.some(g=>groups[g].some(k=>!valid(k,a[k])));
      return section(t('Front panel','Ön panel'),items(a,'display'))+
        section('RGB'+swatch(a),items(a,'led'))+
        section(t('VU meter','VU göstergesi')+(a.vu_count>0?' · '+a.vu_count+t(' styles',' stil'):''),items(a,'meter'))+
        section(t('Screen and timers','Ekran ve zamanlayıcılar'),items(a,'system'),
          missing?t('— means unavailable.','— işareti veri olmadığını gösterir.'):'');
    }
    function hardware(a){
      const routing=a.dacVolumeDirect>0?t('Fixed output is on. Switch it off to change outputs.','Sabit çıkış açık. Çıkışı değiştirmek için önce kapat.'):
        a.output===2?t('Fixed output applies to speaker outputs.','Sabit seviye hoparlör çıkışları içindir.'):
        t('Gain and automatic impedance require headphones.','Kazanç ve otomatik empedans için kulaklık gerekli.');
      return section(t('DAC and dial','DAC ve düğme'),items(a,'dac'))+
        section(t('Output and gain','Çıkış ve kazanç'),items(a,'routing'),routing)+
        section(t('Digital inputs','Dijital girişler'),items(a,'digital'))+
        section(t('Power and startup','Güç ve açılış'),items(a,'startup'));
    }

    function editor(a){
      const {key:k,value:n,armed}=draft,g=groupOf(k),low=ranges[k][0],high=maxFor(k,a);
      const choices=values(k)?.slice(0,high+1);
      const name=settingName(k);
      const amounts=toggle(k)&&n===1&&['color','loudness','width','crossfeed','effect'].includes(g)?
        groups[g].slice(1).map(x=>title(x)+' '+show(x,a[x])).join(' · '):'';
      const current=g==='bluetooth'?bt(a.bt_status):k==='power'?onOff()[1]:show(k,a[k]);
      const target=k==='bt_play'?(a.bt_status===1?t('Pause','Duraklat'):t('Play','Çal')):show(k,n);
      const noReadback=optional(k)&&a[k]===undefined;
      const effect=caution(k,n,a);
      const inputs=armed||command(k)||k==='input'||k==='peqEnable'?'':choices?
        '<div class="ctlChoices'+(choices.length>=4?' ctlMulti':'')+(k==='bootSound'||k==='hdmiType'?' ctlDense':'')+'">'+
        choices.map((label,i)=>'<button data-choice="'+i+'" aria-pressed="'+(n===i)+'">'+label+'</button>').join('')+'</div>':
        '<div class="ctlSlider"><button data-step="-1" aria-label="'+t('Decrease','Azalt')+'">'+icon('minus')+'</button>'+
        '<input id="controlRange" type="range" min="'+low+'" max="'+high+'" step="1" value="'+n+'" aria-label="'+name+'">'+
        '<button data-step="1" aria-label="'+t('Increase','Artır')+'">'+icon('plus')+'</button></div>';
      if(armed&&advanced(k))return '<section id="controlReview" class="ctlArmed"><h3>'+svg(glyphs[k])+
        t('Confirm change','Değişikliği onayla')+'</h3><div class="ctlFinal">'+name+'</div><div class="ctlCompare"><div>'+
        t('Current','Mevcut')+'<b>'+current+'</b></div>'+icon('next')+'<div>'+t('Target','Hedef')+
        '<b id="controlTarget">'+target+'</b></div></div><p>'+effect+'</p>'+
        (noReadback?'<p>'+t('The X8 cannot confirm the result here. Check the front panel.','X8 sonucu buradan doğrulayamıyor. Ön paneli kontrol et.')+'</p>':'')+
        '</section>';
      return '<section id="controlReview"><h3>'+svg(glyphs[k])+name+(g==='led'?swatch(a,k,n):'')+'</h3><div class="ctlCompare"><div>'+
        t('Current','Mevcut')+'<b>'+current+'</b></div>'+icon('next')+'<div>'+t('Target','Hedef')+
        '<b id="controlTarget">'+target+'</b></div></div>'+inputs+
        (amounts?'<p class="ctlAmounts">'+amounts+'</p>':'')+
        (effect?'<p>'+effect+'</p>':'')+
        (noReadback?'<p class="ctlWarn">'+t('Current value unavailable. Choose a target to review.','Mevcut değer okunamadı. İncelemek için hedef seç.')+'</p>':'')+
        '</section>';
    }
    function actions(){
      if(!draft)return '';
      const next=advanced(draft.key)&&!draft.armed;
      const label=next?t('Review','İncele'):owner.demo?t('Try in demo','Demoda dene'):
        draft.armed?(draft.key==='power'?t('Power off','Kapat'):t('Confirm','Onayla')):t('Apply','Uygula');
      return '<button id="controlCancel">'+button('close',t('Cancel','Vazgeç'))+'</button><button id="'+
        (draft.armed?'controlConfirm':'controlApply')+'" disabled>'+button(next?'next':draft.key==='power'?'power':'check',label)+'</button>';
    }
    function submitReady(){
      return (owner.demo||ui.canControl())&&allowed(owner.state,draft.key,draft.value)&&
        stillCurrent(draft,owner.state)&&live(owner)&&(!draft.armed||performance.now()>=draft.armed);
    }
    function updateApply(){
      if(!draft)return;
      const {key,value}=draft;
      if($('controlRange')){
        $('controlTarget').textContent=show(key,value);
        $('controlRange').value=value;$('controlRange').setAttribute('aria-valuetext',show(key,value));
        panel.querySelectorAll('[data-step]').forEach(b=>{
          const next=value+Number(b.dataset.step);
          b.disabled=!valid(key,next)||next>maxFor(key,owner.state);
        });
        const sw=panel.querySelector('#controlReview .ctlSwatch');
        if(sw)sw.style.background='rgb('+light(owner.state,key,value).join(',')+')';
      }
      $(draft.armed?'controlConfirm':'controlApply').disabled=!submitReady();
    }
    function render(){
      if(!owner)return;
      const v=ui.view(),a=v.state;
      if(v!==owner||!a||!v.connected){close();return;}
      const fresh=live(v),waiting=v.controlAction==='sending';
      if(undo&&(!fresh||!stillCurrent(undo,a))){
        undo=null;notice=t('X8 settings changed.','X8 ayarları değişti.');
      }
      if(draft&&(!fresh||!stillCurrent(draft,a))){
        draft=pressed=null;notice=t('X8 changed. Review the settings again.','X8 durumu değişti. Ayarları yeniden incele.');
      }
      if(lastAction!==v.controlAction){
        lastAction=v.controlAction;
        if(waiting)notice=t('Checking the X8…','X8 kontrol ediliyor…');
        else if(lastAction==='verified'&&issued){
          const {key,value,before}=issued;
          notice=t('Verified on X8','X8’de doğrulandı')+' · '+title(key)+' '+show(key,value);
          undo=advanced(key)||command(key)||key==='peqEnable'?null:{key,value:before[key],before:{...a}};
          issued=null;
        }else if(lastAction==='changed')notice=t('X8 changed. No setting sent.','X8 durumu değişti. Ayar gönderilmedi.');
        else if(lastAction==='sent')notice=t('Command sent. Check the X8 for the result.','Komut gönderildi. Sonucu X8’den kontrol et.');
        else if(lastAction==='unconfirmed')notice=t('Change unconfirmed. Check the X8 before retrying.','Değişiklik doğrulanamadı. Tekrar denemeden önce X8’i kontrol et.');
      }
      const next=JSON.stringify([tab,a,draft?.key,draft?.armed,fresh,waiting,!!v.bluetooth,v.bluetoothError]);
      if(stamp!==next){
        stamp=next;
        panel.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===tab)));
        const content=$('controlContent');
        content.dataset.paneView=tab;
        content.innerHTML=draft?editor(a):({audio,input,display,advanced:hardware}[tab])(a);
        content.scrollTop=draft?0:scroll;
        if(!draft&&tab==='input')track(v);
        $('controlActions').hidden=!draft;
        $('controlActions').innerHTML=actions();
        panel.querySelector('.controlBottom').hidden=!!draft;
      }
      if($('controlTrack'))$('controlTrack').disabled=!fresh||waiting||!ui.availableForDetails?.();
      updateApply();
      $('controlRefresh').hidden=v.demo||!!draft;$('controlRefresh').disabled=waiting;
      $('controlUndo').hidden=!undo||!!draft||waiting||!allowed(a,undo.key,undo.value);
      const status=waiting?t('Checking the X8…','X8 kontrol ediliyor…'):
        !fresh&&lastAction!=='sent'?t('Waiting for a fresh reading.','Güncel veri bekleniyor.'):
        notice||(v.demo?t('Demo · No X8 connected','Demo · X8 bağlı değil'):
          tab==='input'?t('Select a source to review the switch.','Değişikliği incelemek için bir giriş seç.'):
          t('Tap a setting to review it.','İncelemek için bir ayara dokun.'));
      if($('controlStatus').textContent!==status)$('controlStatus').textContent=status;
    }
    function submit(e,id){
      const {key,value,before,armed}=draft;
      if(!!armed!==(id==='controlConfirm')||(e.detail>0&&(!pressed||pressed.draft!==draft||
         pressed.id!==id||pressed.value!==value))||!submitReady()||document.hidden||!document.hasFocus())return;
      pressed=null;
      if(advanced(key)&&!armed){
        // Never dispatch an advanced command from a double tap on Review.
        draft.armed=performance.now()+600;
        stamp=null;render();return;
      }
      issued=draft;draft=undo=null;stamp=null;
      if(owner.demo){
        if(!command(key))owner.state={...owner.state,[key]:value};
        notice=t('Demo only','Yalnızca demo');issued=null;
        w.onMonitorChange(owner,'demoControl');
      }else if(!ui.changeControl(key,value,before,!!armed)){
        issued=null;notice=t('Busy. Review the setting again.','Meşgul. Ayarı tekrar incele.');
      }
    }
    panel.oninput=e=>{
      if(e.target.id!=='controlRange'||!draft||draft.armed)return;
      draft.value=e.target.valueAsNumber;updateApply();
    };
    panel.onpointerdown=e=>{
      const b=e.target.closest('#controlApply,#controlConfirm');
      pressed=b&&draft&&!b.disabled?{id:b.id,draft,value:draft.value}:null;
    };
    panel.onpointercancel=()=>{pressed=null;};
    panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!owner||!e.isTrusted||!panel.contains(b))return;
      const a=owner.state,d=b.dataset;
      if(b.id==='controlDone'){close();return;}
      if(d.pane){
        if(tab==='input'&&d.pane!==tab)ui.clearBluetooth?.();
        if(undo&&d.pane!==tab){undo=null;notice='';}
        tab=d.pane;scroll=0;draft=pressed=null;stamp=null;
      }else if(b.id==='controlRefresh'){notice='';ui.refresh();}
      else if(b.id==='controlTrack'){
        stamp=null;ui.loadBluetooth?.();return;
      }else if(b.id==='controlCancel'){draft=pressed=null;stamp=null;}
      else if(b.id==='controlUndo'&&undo&&stillCurrent(undo,a)){
        const where=paneOf(undo.key);
        if(tab==='input'&&where!==tab)ui.clearBluetooth?.();
        tab=where;review(undo.key,undo.value,a);return;
      }else if(d.source!==undefined){review('input',Number(d.source),a);return;}
      else if(d.bt){review(d.bt==='play'?'bt_play':'bt_next',d.bt==='prev'?0:1,a);return;}
      else if(d.edit){
        const k=d.edit;
        review(k,k==='power'?0:toggle(k)?1-a[k]:a[k],a);return;
      }else if(d.choice!==undefined&&draft&&!draft.armed){draft.value=Number(d.choice);stamp=null;}
      else if(d.step&&draft&&!draft.armed){draft.value+=Number(d.step);updateApply();return;}
      else if((b.id==='controlApply'||b.id==='controlConfirm')&&draft)submit(e,b.id);
      render();
    };
    return {open,close,update(v,kind){if(!owner)return;if(kind==='pause'){draft=pressed=undo=null;stamp=null;}render();}};
  }
  w.X8Controls=Object.assign(controls,{allowed,matches,advanced,restriction,effects});
})(window);
