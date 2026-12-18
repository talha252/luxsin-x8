'use strict';
// Single-setting editor. Changes stay in memory until a trusted Apply tap.
// The Android client independently enforces the ranges and checks the X8.
(function(w){
  const t=(en,tr)=>w.X8Locale.get()==='tr'?tr:en;
  const options={
    input:()=>['USB-B','USB-C',t('Coaxial','Koaksiyel'),t('Optical','Optik'),'Bluetooth','I²S'],
    screenLight:()=>[t('Bright','Parlak'),t('Medium','Orta'),t('Dim','Loş')],
    buttonLight:()=>[t('Off','Kapalı'),...options.screenLight()],
    // This field is inverted in Luxsin's X8 controller.
    knob_breathlight:()=>[t('On','Açık'),t('Off','Kapalı')],
    crossfeed_value:()=>['BS2B','Popular','Relax']
  };
  const onOff=()=>[t('Off','Kapalı'),t('On','Açık')];
  const groups={
    color:['color_enable','color_bass_gain','color_mid_gain','color_treble_gain'],
    loudness:['loudness_enable','loudness_bass_gain','loudness_treble_gain','loudness_threshold_gain'],
    width:['width_enable','width_value'],crossfeed:['crossfeed_enable','crossfeed_value'],
    display:['screenLight','buttonLight','knob_breathlight'],input:['input']
  };
  const ranges={input:[0,5],screenLight:[0,2],buttonLight:[0,3],knob_breathlight:[0,1],
    color_enable:[0,1],color_bass_gain:[-100,100],color_mid_gain:[-100,100],color_treble_gain:[-100,100],
    loudness_enable:[0,1],loudness_bass_gain:[0,100],loudness_treble_gain:[0,100],loudness_threshold_gain:[-40,0],
    crossfeed_enable:[0,1],crossfeed_value:[0,2],width_enable:[0,1],width_value:[0,100]};
  const groupOf=k=>Object.keys(groups).find(g=>groups[g].includes(k));
  const valid=(k,n)=>Object.prototype.hasOwnProperty.call(ranges,k)&&Number.isInteger(n)&&n>=ranges[k][0]&&n<=ranges[k][1];
  const flag=k=>k.endsWith('_enable');
  const values=k=>flag(k)?onOff():options[k]?.();
  const title=k=>({
    input:t('Input','Giriş'),screenLight:t('Screen brightness','Ekran parlaklığı'),
    buttonLight:t('Knob light','Düğme ışığı'),knob_breathlight:t('Pulse with screen off','Ekran kapalıyken nabız efekti'),
    color_enable:t('Tone','Ton'),loudness_enable:'Loudness',crossfeed_enable:'Crossfeed',
    width_enable:t('Stereo width','Stereo genişlik'),width_value:t('Width','Genişlik'),
    crossfeed_value:t('Preset','Profil'),loudness_threshold_gain:t('Threshold','Eşik'),
    bass:t('Bass','Bas'),mid:t('Midrange','Orta'),treble:t('Treble','Tiz')
  })[k.endsWith('_gain')&&k!=='loudness_threshold_gain'?k.split('_')[1]:k];
  function show(k,n){
    if(!valid(k,n))return '—';
    if(values(k))return values(k)[n];
    if(k==='loudness_threshold_gain'||k==='width_value')return String(n).replace('-','−');
    return (n>0?'+':'')+(n/10).toFixed(1).replace('-','−').replace('.',t('.',','))+' dB';
  }
  function direct(a){
    const s=String(a.audioFormat||''),m=s.match(/(\d{2,6}(?:[.,]\d+)?)\s*(k?)hz/i);
    return /\bDSD/i.test(s)||!!(m&&Number(m[1].replace(',','.'))*(m[2]?1000:1)>192000);
  }
  function restriction(a,g){
    if(!valid('input',a.input)||!Number.isInteger(a.volume)||!Number.isInteger(a.msgCount)||
       ![0,1,2,3].includes(a.output))return t('Incomplete X8 status. Refresh to check again.','X8 verileri eksik. Yeniden kontrol et.');
    if(g==='display')return '';
    if(!(a.output===2||(a.output===0&&a.dacVolumeDirect===0))||![0,1,2,3].includes(a.dacGain))
      return t('Check gain and use headphones or XLR with passthrough off.','Kazancı kontrol et. Kulaklık veya sabit seviye kapalıyken XLR kullan.');
    if(g==='input')return '';
    if(g==='crossfeed'&&a.output!==2)return t('Headphones only','Yalnızca kulaklık');
    if(a.dsp_enable!==1||a.audio_enable!==1||direct(a))
      return t('Check bypass and both DSP switches. Use PCM up to 192 kHz.','Bypass ve iki DSP anahtarını kontrol et. En fazla 192 kHz PCM kullan.');
    return '';
  }
  function allowed(a,k,n){
    const g=groupOf(k);
    if(!g||!a||!valid(k,n)||!valid(k,a[k])||a[k]===n||restriction(a,g))return false;
    if(g==='display'||g==='input')return true;
    const keys=groups[g];
    if(!valid(keys[0],a[keys[0]]))return false;
    return !(flag(k)&&n===1)||keys.every(x=>valid(x,a[x]));
  }
  function matches(before,after,key){
    if(!before||!after)return false;
    return [...new Set([...Object.keys(before),...Object.keys(after)])].every(k=>
      k==='bt_status'||(key&&k==='msgCount')||(key==='input'&&k==='audioFormat')||before[k]===after[k]);
  }
  function controls({$,ui,icon}){
    const panel=document.createElement('dialog');
    panel.id='controls';panel.setAttribute('translate','no');panel.setAttribute('aria-labelledby','controlTitle');
    document.body.append(panel);
    let owner,tab,draft,timer,stamp,notice='',lastAction='',pressed=null,issued=null,undo=null;
    const bt=n=>[t('Disconnected','Bağlı değil'),t('Playing','Çalıyor'),t('Paused','Duraklatıldı')][n]??
      (Number.isInteger(n)?t('Code ','Kod ')+n:t('Unknown','Bilinmiyor'));
    const live=v=>v.demo||(v.live&&!document.hidden&&Date.now()>=v.checked&&Date.now()-v.checked<4500&&
      Date.now()>=v.observed&&Date.now()-v.observed<30000);
    const review=(k,n,before)=>{draft={key:k,value:n,before:{...before}};notice='';stamp=null;render();};
    function open(pane){
      if(panel.open||!ui.view().state)return;
      owner=ui.view();tab=pane;draft=issued=undo=stamp=null;notice='';lastAction=owner.controlAction;
      if(lastAction==='unconfirmed')notice=t('Last change unconfirmed. Check the X8.','Son değişiklik doğrulanamadı. X8’i kontrol et.');
      panel.innerHTML='<div class="row"><h2 id="controlTitle">'+icon('mix')+t('X8 controls','X8 ayarları')+
        '</h2><button id="controlDone">'+t('Done','Bitti')+'</button></div>'+
        '<div class="controlTabs">'+[['audio',t('Audio','Ses')],['input',t('Input','Giriş')],['display',t('Lights','Işıklar')]]
          .map(([key,label])=>'<button data-pane="'+key+'">'+label+'</button>').join('')+'</div>'+
        '<div id="controlContent"></div><div class="controlBottom"><div id="controlStatus" role="status"></div>'+
        '<button id="controlUndo" hidden>'+t('Undo','Geri al')+'</button>'+
        '<button id="controlRefresh" aria-label="'+t('Refresh','Yenile')+'">'+icon('refresh')+'</button></div>';
      render();panel.showModal();timer=setInterval(render,400);
    }
    function close(){
      if(!panel.open)return false;
      clearInterval(timer);owner=draft=pressed=issued=undo=null;
      panel.close();panel.textContent='';return true;
    }
    panel.oncancel=e=>{e.preventDefault();close();};
    function item(a,k){
      const next=flag(k)?1-a[k]:a[k]===ranges[k][0]?a[k]+1:a[k]-1;
      const enabled=allowed(a,k,next)&&live(owner)&&owner.controlAction!=='sending';
      return '<button class="ctlItem" data-edit="'+k+'" '+(enabled?'':'disabled')+'><span>'+title(k)+
        '</span><b class="'+(flag(k)&&a[k]===1?'ctlOn':'')+'">'+show(k,a[k])+'</b>'+icon('next')+'</button>';
    }
    function audio(a){
      const problem=restriction(a,'color');
      const indicators=[a.output===2?t('Headphones','Kulaklık'):['XLR','RCA','','XLR + RCA'][a.output],
        a.dsp_enable===1&&a.audio_enable===1&&!direct(a)?t('DSP on','DSP açık'):t('Check DSP','DSP kontrolü'),
        'PEQ '+(onOff()[a.peqEnable]||'—')];
      return '<div class="ctlTags">'+indicators.filter(Boolean).join('  ·  ')+'</div>'+
        (problem?'<p class="ctlWarn">'+problem+'</p>':'')+
        ['color','loudness','width','crossfeed'].map(g=>{
          const [key,...more]=groups[g],available=valid(key,a[key]),hp=g==='crossfeed'&&a.output!==2;
          const fields=more.filter(k=>valid(k,a[k]));
          return '<section class="ctlSet">'+item(a,key)+
            (hp?'<p>'+restriction(a,g)+'</p>':!available?'<p>'+t('Not reported','Veri yok')+'</p>':
            '<div class="ctlFields">'+fields.map(k=>item(a,k)).join('')+'</div>'+
            (fields.length!==more.length?'<p>'+t('Some values are unavailable. Check Luxsin.','Eksik değerler için Luxsin’i kontrol et.')+'</p>':''))+'</section>';
        }).join('');
    }
    function input(a){
      const problem=restriction(a,'input');
      return '<div class="ctlSource">'+icon('bluetooth')+'Bluetooth <b>'+bt(a.bt_status)+'</b></div>'+
        (problem?'<p class="ctlWarn">'+problem+'</p>':'')+
        '<div id="ctlInputs">'+options.input().map((name,i)=>'<button data-source="'+i+'" '+
          (allowed(a,'input',i)&&live(owner)&&owner.controlAction!=='sending'?'':'disabled')+
          ' aria-pressed="'+(a.input===i)+'" class="'+(draft?.value===i?'ctlTarget':'')+'">'+
          icon(['usb','usb','coax','signal','bluetooth','chip'][i])+name+'</button>').join('')+'</div>'+
        (!draft?'<p class="ctlInfo">'+t('Select a source to review the switch.','Değişikliği incelemek için bir giriş seç.')+'</p>':'');
    }
    function display(a){
      return '<p class="ctlInfo">'+t('Front panel lighting only.','Yalnızca ön panel aydınlatması.')+'</p>'+
        '<section class="ctlSet">'+groups.display.map(k=>item(a,k)).join('')+'</section>'+
        (groups.display.some(k=>!valid(k,a[k]))?'<p class="ctlInfo">'+t('— means the X8 did not report this setting.','— işareti X8’in bu ayarı bildirmediğini gösterir.')+'</p>':'');
    }
    function editor(a){
      const k=draft.key,n=draft.value,g=groupOf(k),[low,high]=ranges[k],choices=values(k);
      const heading=title(groups[g][0]);
      const name=g==='input'||g==='display'||flag(k)?title(k):heading+' · '+title(k);
      const sound=g!=='input'&&g!=='display';
      const effect=g==='input'?t('The new source may already be playing. Check its level first.','Yeni kaynak çalıyor olabilir. Önce ses seviyesini kontrol et.'):
        !sound?t('Only the lighting changes.','Yalnızca ışık değişir.'):
        !flag(k)&&a[groups[g][0]]===0?t('This setting is stored while the effect is off.','Efekt kapalı kalır. Bu değer kaydedilir.'):
        t('This can change the listening level.','Dinleme seviyesi değişebilir.');
      const amounts=flag(k)&&n===1?groups[g].slice(1).map(x=>title(x)+' '+show(x,a[x])).join(' · '):'';
      const inputs=k==='input'?'':choices?
        '<div class="ctlChoices">'+choices.map((label,i)=>'<button data-choice="'+i+'" aria-pressed="'+(n===i)+'">'+label+'</button>').join('')+'</div>':
        '<div class="ctlSlider"><button data-step="-1" aria-label="'+t('Decrease','Azalt')+'">'+icon('minus')+'</button>'+
        '<input id="controlRange" type="range" min="'+low+'" max="'+high+'" step="1" value="'+n+'" aria-label="'+name+'">'+
        '<button data-step="1" aria-label="'+t('Increase','Artır')+'">'+icon('plus')+'</button></div>';
      return '<section id="controlReview"><h3>'+name+'</h3><div class="ctlCompare"><div>'+
        t('Current','Mevcut')+'<b>'+show(k,a[k])+'</b></div>'+icon('next')+'<div>'+t('Target','Hedef')+
        '<b id="controlTarget">'+show(k,n)+'</b></div></div>'+inputs+
        (amounts?'<p class="ctlAmounts">'+amounts+'</p>':'')+'<p>'+effect+'</p>'+
        '<div class="ctlActions"><button id="controlCancel">'+t('Cancel','Vazgeç')+
        '</button><button id="controlApply">'+(owner.demo?t('Try in demo','Demoda dene'):t('Apply','Uygula'))+'</button></div></section>';
    }
    function updateApply(){
      if(!draft||!$('controlApply'))return;
      const {key,value,before}=draft;
      $('controlTarget').textContent=show(key,value);
      if($('controlRange')){
        $('controlRange').value=value;$('controlRange').setAttribute('aria-valuetext',show(key,value));
        panel.querySelectorAll('[data-step]').forEach(b=>b.disabled=!valid(key,value+Number(b.dataset.step)));
      }
      $('controlApply').disabled=!(owner.demo||ui.canControl())||!allowed(owner.state,key,value)||
        !matches(before,owner.state)||!live(owner);
    }
    function render(){
      if(!owner)return;
      const v=ui.view(),a=v.state;
      if(v!==owner||!a||!v.connected){close();return;}
      const fresh=live(v),waiting=v.controlAction==='sending';
      if(undo&&(!fresh||!matches(undo.before,a))){
        undo=null;notice=t('X8 settings changed.','X8 ayarları değişti.');
      }
      if(draft&&(!fresh||!matches(draft.before,a))){
        draft=pressed=null;notice=t('X8 changed. Review the settings again.','X8 durumu değişti. Ayarları yeniden incele.');
      }
      if(lastAction!==v.controlAction){
        lastAction=v.controlAction;
        if(waiting)notice=t('Checking the X8…','X8 kontrol ediliyor…');
        else if(lastAction==='verified'&&issued){
          notice=t('Verified on X8','X8’de doğrulandı')+' · '+title(issued.key)+' '+show(issued.key,issued.value);
          undo={key:issued.key,value:issued.before[issued.key],before:{...a}};issued=null;
        }else if(lastAction==='changed')notice=t('X8 changed. No setting sent.','X8 durumu değişti. Ayar gönderilmedi.');
        else if(lastAction==='unconfirmed')notice=t('Change unconfirmed. Check the X8 before retrying.','Değişiklik doğrulanamadı. Tekrar denemeden önce X8’i kontrol et.');
      }
      const next=JSON.stringify([tab,a,draft?.key,draft?.key==='input'?draft.value:null,fresh,waiting]);
      if(stamp!==next){
        stamp=next;
        panel.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===tab)));
        $('controlContent').innerHTML=(!draft||tab==='input'?({audio,input,display}[tab])(a):'')+(draft?editor(a):'');
        panel.scrollTop=0;
      }
      updateApply();
      $('controlRefresh').hidden=v.demo||!!draft;$('controlRefresh').disabled=waiting;
      $('controlUndo').hidden=!undo||!!draft||waiting||!allowed(a,undo.key,undo.value);
      const status=!fresh?t('Waiting for a fresh reading.','Güncel veri bekleniyor.'):
        waiting?t('Checking the X8…','X8 kontrol ediliyor…'):
        notice||(v.demo?t('Demo · No X8 connected','Demo · X8 bağlı değil'):
          draft?t('No change sent yet.','Henüz değişiklik gönderilmedi.'):
          t('Tap a setting to review it.','İncelemek için bir ayara dokun.'));
      if($('controlStatus').textContent!==status)$('controlStatus').textContent=status;
    }
    panel.oninput=e=>{
      if(e.target.id!=='controlRange'||!draft)return;
      draft.value=e.target.valueAsNumber;updateApply();
    };
    panel.onpointerdown=e=>{pressed=e.target.closest('#controlApply')?{...draft}:null;};
    panel.onpointercancel=()=>{pressed=null;};
    panel.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!owner||!e.isTrusted)return;
      const a=owner.state,d=b.dataset;
      if(b.id==='controlDone'){close();return;}
      if(d.pane){tab=d.pane;draft=null;stamp=null;}
      else if(b.id==='controlRefresh'){notice='';ui.refresh();}
      else if(b.id==='controlCancel'){draft=null;stamp=null;}
      else if(b.id==='controlUndo'&&undo&&matches(undo.before,a)){tab=groupOf(undo.key)==='display'?'display':undo.key==='input'?'input':'audio';review(undo.key,undo.value,a);return;}
      else if(d.source!==undefined){review('input',Number(d.source),a);return;}
      else if(d.edit){const k=d.edit;review(k,flag(k)?1-a[k]:a[k],a);return;}
      else if(d.choice!==undefined&&draft){draft.value=Number(d.choice);stamp=null;}
      else if(d.step&&draft){draft.value+=Number(d.step);updateApply();return;}
      else if(b.id==='controlApply'&&draft){
        const {key,value,before}=draft;
        if((e.detail>0&&(!pressed||pressed.key!==key||pressed.value!==value||pressed.before!==before))||
           !matches(before,a)||!allowed(a,key,value)||!live(owner)||document.hidden||!document.hasFocus())return;
        issued=draft;draft=pressed=undo=null;stamp=null;
        if(owner.demo){
          owner.state={...a,[key]:value};notice=t('Demo only','Yalnızca demo');issued=null;
          w.onMonitorChange(owner,'demoControl');
        }else if(!ui.changeControl(key,value,before)){
          issued=null;notice=t('Busy. Review the setting again.','Meşgul. Ayarı tekrar incele.');
        }
      }
      render();
    };
    return {open,close,update(v,kind){if(!owner)return;if(kind==='pause'){draft=pressed=undo=null;stamp=null;}render();}};
  }
  w.X8Controls=Object.assign(controls,{allowed,matches});
})(window);
