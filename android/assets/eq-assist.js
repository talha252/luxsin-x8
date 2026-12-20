'use strict';
// The assistant can only read a local snapshot and submit one undoable edit.
// It receives no transport, preset bank, recording, or device address.
window.X8EQAssist=function(){
  const dialog=document.createElement('dialog');
  dialog.id='eqAssist';
  dialog.setAttribute('aria-labelledby','assistTitle');
  dialog.setAttribute('translate','no');
  document.body.append(dialog);
  const $=id=>dialog.querySelector('#'+id);
  const t=(en,tr)=>dialog.lang==='tr'?tr:en;
  const decimal=n=>String(n).replace('.',t('.',',')).replace('-','−');
  const db=n=>(n>0?'+':'')+decimal(n.toFixed(1));
  const clone=o=>JSON.parse(JSON.stringify(o));
  const E=window.X8CurveEditor,advisor=window.X8EQAdvisor,handoff=window.X8EQHandoff;
  const labels={
    vocal_up:['Clearer vocals','Daha net vokal'],vocal_down:['Softer vocals','Yumuşak vokal'],
    bass_down:['Less bass','Daha az bas'],bass_up:['Deeper bass','Derin bas'],
    warmth_down:['Less low-mid haze','Daha temiz alt orta'],warmth_up:['More warmth','Daha sıcak'],
    treble_down:['Softer treble','Yumuşak tiz'],treble_up:['More air','Daha ferah'],
    sibilance_down:['Softer S sounds','Yumuşak S sesleri'],punch_up:['More punch','Daha vurucu']
  };
  const goal=k=>t(...labels[k]);
  let api,base,rate,goals,strength,excluded,next,priorFocus;
  let chat=false;
  const hz=n=>n>=1000?decimal(Math.round(n/10)/100)+' kHz':Math.round(n)+' Hz';
  const level=n=>Number.isFinite(n)?db(Math.abs(n)<.05?0:n)+' dB':'—';
  function inspect(){
    const info=advisor.inspect({doc:base.doc,device:api.device,rate});
    const names=[t('Bass','Bas'),t('Presence','Vokal'),t('Treble','Tiz')];
    $('assistCurve').innerHTML=info.values.map(({hz:f,db:g},i)=>
      '<div><span>'+names[i]+'</span><strong>'+level(g)+'</strong><span>'+hz(f)+'</span></div>').join('');
    $('assistPeak').textContent=Number.isFinite(info.peakDb)?
      t('Peak ','Tepe ')+level(info.peakDb)+' · '+hz(info.peakHz)+
      t(' before preamp',' · ön kazanç hariç'):t('Check the PCM range.','PCM aralığını kontrol et.');
  }
  function explain(r){
    if(r.reason==='range')return t('Outside the modeled frequency range.','Modellenen frekans aralığının dışında.');
    const effect={
      bass_down:t('Reduce bass masking','Bas örtmesini azalt'),
      bass_up:t('Extend the low end','Alt bası güçlendir'),
      warmth_down:t('Reduce low-mid buildup','Alt orta frekansları temizle'),
      warmth_up:t('Add body to voices','Sese gövde kat'),
      treble_down:t('Soften bright highs','Parlak tizleri yumuşat'),
      treble_up:t('Lift upper harmonics','Üst harmonikleri artır'),
      sibilance_down:t('Tame sharp consonants','Sert ünsüzleri yumuşat'),
      punch_up:t('Emphasize drum impact','Davul vuruşunu belirginleştir'),
      vocal_down:t('Ease vocal presence','Vokali geriye al'),
      vocal_up:r.target<1000?t('Ease low-mid masking','Alt orta frekans örtmesini azalt'):t('Bring words forward','Sözleri öne çıkar')
    };
    const current=t('Draft ','Taslak ')+level(r.before)+' · ';
    if(r.reason==='met')return current+t('Already covered','Hedefe ulaşıldı');
    if(r.reason==='reduced')return current+t('Reduced from ','İlk öneri ')+level(r.requested);
    return current+effect[r.key];
  }
  function proposals(){
    return advisor.propose({doc:base.doc,device:api.device,goals,strength,rate});
  }
  function compose(rows){
    const doc=clone(base.doc);
    let selected;
    rows.forEach((r,i)=>{
      if(r.skip||excluded.has(i))return;
      const index=r.index<0?doc.filters.length:r.index;
      doc.filters[index]=r.band;
      if(selected===undefined)selected=index;
    });
    if(rows.every(r=>r.skip))return {error:rows.some(r=>r.reason==='range')?
      t('Check the current PCM range.','Geçerli PCM aralığını kontrol et.'):
      t('Your draft already covers these goals.','Taslak zaten bu hedefleri karşılıyor.')};
    if(selected===undefined)return {error:t('Select a change.','Bir değişiklik seç.')};
    if(doc.filters.length>10)return {error:t('10 bands maximum. Deselect a new band or free a slot.',
      'En fazla 10 bant. Yeni bir bandın seçimini kaldır veya yer aç.')};
    if(doc.filters.some(b=>Math.abs(b.gain)>15))return {error:t('Gain exceeds ±15 dB. Reduce strength or deselect the band.',
      'Kazanç ±15 dB’yi aşıyor. Gücü azalt veya bandın seçimini kaldır.')};
    if(doc.filters.some(b=>b.fc>=rate/2))return {error:t('A frequency exceeds the current PCM range.',
      'Bir frekans mevcut PCM aralığını aşıyor.')};
    const cost=E.requiredTenths(doc);
    if(cost>150)return {error:t('More than 15 dB of trim needed. Reduce boosts.','15 dB’den fazla pay gerekiyor. Artışları azalt.')};
    doc.preamp=Math.min(doc.preamp,-cost/10)||0;
    const snapshot=E.snapshot({doc,selected,axis:'gain'});
    if(!snapshot)return {error:t('Check the draft bands.','Taslak bantlarını kontrol et.')};
    return {snapshot};
  }
  function plot(doc){
    const shape=d=>window.X8EQ.response({preamp:0,filters:d.filters.filter(f=>!f.off)},rate);
    const before=shape(base.doc),after=shape(doc);
    if(!after.points.length||!before.points.length)return null;
    const range=Math.max(3,Math.ceil(Math.max(...before.points.concat(after.points).map(p=>Math.abs(p[1])))));
    const upper=after.points[after.points.length-1][0];
    const x=f=>28+294*Math.log(f/20)/Math.log(upper/20);
    const y=g=>45-g*36/range;
    const line=curve=>'M'+curve.points.map(([f,g])=>x(f).toFixed(1)+' '+y(g).toFixed(1)).join('L');
    const path=line(after);
    let svg='<defs><linearGradient id="assistFill" x2="0" y2="1"><stop stop-color="#f7bc68" stop-opacity=".28"/><stop offset="1" stop-color="#f7bc68" stop-opacity=".01"/></linearGradient></defs>';
    for(const f of [20,100,1000,10000,20000].filter(f=>f<=upper)){
      const px=x(f);
      svg+='<path d="M'+px+' 9V81" stroke="#303a40"/><text x="'+px+'" y="96" text-anchor="'+(f>=10000?'end':'middle')+'">'+(f>=1000?f/1000+'k':f)+'</text>';
    }
    for(const gain of [range,0,-range])svg+='<path d="M28 '+y(gain)+'H322" stroke="'+(gain===0?'#57636c':'#303a40')+'"/><text text-anchor="end" x="21" y="'+(y(gain)+4)+'">'+(gain>0?'+':'')+decimal(gain)+'</text>';
    $('assistPlot').innerHTML=svg+'<path d="'+path+'L322 81H28Z" fill="url(#assistFill)"/>'+
      '<path d="'+line(before)+'" stroke="#8be3c6" stroke-width="1.7" stroke-dasharray="4 3" fill="none"/>'+
      '<path d="'+path+'" stroke="#f4c17a" stroke-width="2.3" fill="none"/>';
    return -(after.peakDb+doc.preamp);
  }
  function message(id,text=''){
    $(id).textContent=text;
    $(id).hidden=!text;
  }
  function rowHTML(r,i){
    const old=base.doc.filters[r.index],f=r.band;
    const source=r.skip?t('Target','Hedef'):old?t('Band ','Bant ')+(r.index+1):t('New','Yeni');
    const replacement=old&&(old.fc!==f.fc||old.q!==f.q);
    const description=source+' · '+f.fc+' Hz · Q '+decimal(f.q);
    let detail='';
    if(replacement)detail=t('Was ','Önce ')+old.fc+' Hz · Q '+decimal(old.q);
    else if(f.fc!==r.target)detail=t('Near ','Yakın hedef ')+r.target+' Hz';
    return '<button data-assist-band="'+i+'" '+(r.skip?'disabled ':'')+'aria-pressed="'+(!r.skip&&!excluded.has(i))+'">'+
      '<span class="eaCheck" aria-hidden="true"></span><span class="eaGoal">'+goal(r.key)+
      '<span>'+description+'</span>'+(detail?'<span>'+detail+'</span>':'')+
      '<span class="eaWhy">'+explain(r)+'</span></span>'+
      '<span class="eaGains">'+(r.skip?'—':(old?'<span>'+db(old.gain)+' →</span>':'')+db(f.gain)+' dB')+'</span></button>';
  }
  function render(){
    next=null;
    $('assistUse').disabled=true;
    $('assistModel').hidden=true;
    $('assistStats').hidden=true;
    const rows=proposals();
    dialog.querySelectorAll('[data-assist-strength]').forEach(b=>
      b.setAttribute('aria-pressed',String(Number(b.dataset.assistStrength)===strength)));
    $('assistBands').innerHTML=rows.map(rowHTML).join('');
    const {snapshot,error}=compose(rows);
    if(error){message('assistAlert',error);return;}
    const doc=snapshot.doc;
    const margin=plot(doc);
    if(!Number.isFinite(margin)||margin<-.00001){
      message('assistAlert',t('Check the filter response.','Filtre tepkisini kontrol et.'));return;
    }
    $('assistTrim').textContent=(doc.preamp!==base.doc.preamp?db(base.doc.preamp)+' → ':'')+db(doc.preamp)+' dB';
    $('assistMargin').textContent=decimal(Math.max(0,margin).toFixed(1))+' dB';
    $('assistModel').hidden=false;
    $('assistStats').hidden=false;
    message('assistAlert');
    next=snapshot;
    $('assistUse').disabled=false;
  }
  function showRequest(){
    const wish=$('assistWish').value;
    message('assistCopied');
    let prompt='';
    try{
      prompt=handoff.prompt({device:api.device,doc:base.doc,rate:api.rate,
        lang:dialog.lang,wish,goals,strength});
    }catch(e){
      if(e.message!=='unknown')message('assistError',e.message==='conflict'?
        t('Choose compatible goals.','Uyumlu hedefler seç.'):
        t('Check the request and draft.','İsteği ve taslağı kontrol et.'));
    }
    $('assistRequest').value=prompt;
    $('assistOutgoing').hidden=!prompt;
    $('assistCopy').disabled=!prompt;
  }
  function mode(value){
    chat=value;
    $('assistChat').setAttribute('aria-pressed',String(chat));
    $('assistLocal').setAttribute('aria-pressed',String(!chat));
    $('assistExchange').hidden=!chat;
    $('assistChoices').hidden=chat;
    $('assistReview').textContent=chat?t('Review reply','Yanıtı incele'):t('Review changes','Değişiklikleri incele');
    select();
  }
  function select(){
    dialog.querySelectorAll('[data-assist-goal]').forEach(b=>
      b.setAttribute('aria-pressed',String(goals.includes(b.dataset.assistGoal))));
    message('assistError');
    if(chat)showRequest();
    $('assistReview').disabled=chat?!$('assistReply').value.trim():!goals.length&&!$('assistWish').value.trim();
  }
  function step(review){
    $('assistGoals').hidden=review;
    $('assistChanges').hidden=!review;
    $('assistReview').hidden=review;
    $('assistUse').hidden=!review;
    $('assistEdit').hidden=!review;
    if(!review){
      next=null;
      $('assistStats').hidden=true;
      message('assistAlert');
    }
    $('assistBody').scrollTop=0;
  }
  function review(){
    const wish=$('assistWish').value.trim();
    try{
      if(chat){
        const recipe=handoff.parse($('assistReply').value,api.device);
        goals=recipe.intents;strength=recipe.intensity;
      }else if(wish){
        const request=window.X8Intent.predict(wish);
        if(request.error)throw Error(request.error);
        goals=request.intents;
      }
      excluded.clear();
      render();
      step(true);
      $('assistEdit').focus({preventScroll:true});
    }catch(error){
      if(chat){
        message('assistError',error.message==='other'?
          t('This reply is for another output.','Bu yanıt başka bir çıkışa ait.'):
          t('Paste only one valid X8EQ1 line for this output.','Bu çıkış için yalnızca geçerli bir X8EQ1 satırı yapıştır.'));
        $('assistError').scrollIntoView({block:'nearest'});return;
      }
      if(wish)goals=[];
      message('assistError',error.message==='conflict'?
        t('Choose goals that work together.','Birbiriyle uyumlu hedefler seç.'):
        t('Try a shorter request or choose a goal below.','Daha kısa yaz veya aşağıdan bir hedef seç.'));
    }
  }
  function close(){
    if(!dialog.open)return false;
    const done=api.onClose;
    dialog.close();
    dialog.replaceChildren();
    api=base=next=goals=excluded=null;
    if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
    priorFocus=null;
    done?.();
    return true;
  }
  function open(context){
    if(dialog.open||!['t5','lyd5'].includes(context.device))return false;
    base=E.snapshot(context.snapshot());
    if(!base)return false;
    api=context;
    priorFocus=document.activeElement;
    rate=api.rate||48000;
    goals=[];strength=2;excluded=new Set();
    dialog.lang=window.X8Locale.get();
    const label=t('What should change?','Ne değişsin?');
    const shape=t('Response before preamp','Ön kazanç hariç tepki');
    dialog.innerHTML=
      '<div class="eaHead"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4Q10 12 18 13Q10 14 9 22Q8 14 1 13Q8 12 9 4ZM18 1Q18.5 5 23 6Q18.5 7 18 11Q17.5 7 13 6Q17.5 5 18 1Z"/></svg>'+
      '<h2 id="assistTitle">'+t('AI EQ Assistant','YZ EQ Asistanı')+'</h2><span>'+(api.device==='lyd5'?'LYD 5':'T5')+'</span>'+
      '<button id="assistClose" aria-label="'+t('Close','Kapat')+'"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19"/></svg></button></div>'+
      '<div id="assistBody"><section id="assistGoals">'+
      '<div class="eaReport"><div id="assistCurve"></div><p id="assistPeak"></p></div>'+
      '<div class="eaMode"><button id="assistLocal">'+t('On device','Cihazda')+'</button><button id="assistChat">ChatGPT</button></div>'+
      '<h3>'+label+'</h3>'+
      '<textarea id="assistWish" rows="2" autocomplete="off" maxlength="320" spellcheck="false" aria-label="'+label+'" placeholder="'+t('Clearer vocals and less bass masking','Daha net vokal, daha az bas')+'"></textarea>'+
      '<p id="assistError" role="alert" hidden></p>'+
      '<div id="assistChoices"><p class="eaHint">'+t('Or choose up to four goals','Ya da en fazla dört hedef seç')+'</p>'+
      '<div class="eaGoals">'+Object.keys(labels).map(k=>'<button data-assist-goal="'+k+'"><span aria-hidden="true" class="eaCheck"></span>'+goal(k)+'</button>').join('')+'</div></div>'+
      '<div id="assistExchange" hidden><p>'+t('Copy your request and EQ settings into ChatGPT. Nothing is sent automatically.',
        'İsteğini ve EQ ayarlarını ChatGPT’ye kopyala. Uygulama kendiliğinden veri göndermez.')+'</p>'+
      '<div id="assistOutgoing" hidden><details id="assistPreview"><summary>'+t('View request','İsteği göster')+'</summary>'+
      '<textarea id="assistRequest" rows="6" readonly aria-label="'+t('Request','İstek')+'"></textarea></details>'+
      '<button id="assistCopy">'+t('Copy request','İsteği kopyala')+'</button><p id="assistCopied" role="status" hidden></p></div>'+
      '<label for="assistReply">'+t('Paste reply','Yanıtı yapıştır')+'</label>'+
      '<textarea rows="2" id="assistReply" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="X8EQ1 …"></textarea>'+
      '<p>'+t('Paste the single recipe line here. If you switch apps, reopen AI EQ → ChatGPT to review it against the current draft.',
        'Tek satırlık tarifi buraya yapıştır. Uygulama değiştirirsen mevcut taslakla karşılaştırmak için YZ ile EQ → ChatGPT’yi yeniden aç.')+'</p></div></section>'+
      '<section id="assistChanges" hidden><div class="eaRow"><h3>'+t('Adjustments','Değişiklikler')+'</h3><button id="assistEdit">'+t('Edit goals','Hedefleri düzenle')+'</button></div>'+
      '<div class="eaStrength">'+[t('Gentle','Hafif'),t('Standard','Standart'),t('Strong','Güçlü')].map((l,i)=>'<button data-assist-strength="'+(i+1)+'">'+l+'</button>').join('')+'</div>'+
      '<div id="assistModel"><div class="eaLegend"><span>'+t('Draft','Taslak')+'</span><span>'+t('Proposed','Öneri')+'</span><span>'+
      (api.rate?'':'Ref. ')+decimal(rate/1000)+' kHz</span></div><svg id="assistPlot" role="img" aria-label="'+shape+'" viewBox="0 0 330 102"></svg>'+
      '<p>'+shape+'</p></div><div id="assistBands"></div></section></div>'+
      '<div class="eaFoot"><div id="assistStats" hidden><div>'+t('Preamp','Ön kazanç')+'<strong id="assistTrim"></strong></div><div>'+t('Modeled headroom','Tahmini pay')+'<strong id="assistMargin"></strong></div></div>'+
      '<p id="assistAlert" role="status" hidden></p><button id="assistReview">'+t('Review changes','Değişiklikleri incele')+'</button>'+
      '<button id="assistUse" hidden>'+t('Use in draft','Taslakta kullan')+'</button></div>';
    $('assistWish').oninput=()=>{goals=[];$('assistReply').value='';select();};
    $('assistReply').oninput=()=>{
      message('assistError');
      $('assistReview').disabled=!$('assistReply').value.trim();
    };
    $('assistWish').onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();if(!$('assistReview').disabled)review();}
    };
    inspect();mode(false);step(false);dialog.showModal();
    return true;
  }
  dialog.onclick=e=>{
    const b=e.target.closest('button');
    if(!e.isTrusted||!dialog.open||!b||b.disabled||b.closest('[hidden]'))return;
    const {assistGoal:key,assistStrength:level,assistBand:index}=b.dataset;
    if(b.id==='assistClose')close();
    else if(b.id==='assistChat'||b.id==='assistLocal')mode(b.id==='assistChat');
    else if(b.id==='assistCopy'&&chat){
      const text=$('assistRequest').value;
      if(!text)return;
      let ok=false;
      try{ok=window.X8?.copyDesign?.(text)===true;}catch(_){}
      if(!ok){
        $('assistPreview').open=true;
        $('assistRequest').select();
      }
      message('assistCopied',ok?t('Copied. Paste into ChatGPT.','Kopyalandı. ChatGPT’ye yapıştır.'):
        t('Copy the selected request manually.','Seçili isteği elle kopyala.'));
    }
    else if(key){
      const chosen=goals.includes(key);
      if(!chosen&&goals.length>=4){
        message('assistError',t('Choose up to four goals.','En fazla dört hedef seç.'));return;
      }
      $('assistWish').value='';$('assistReply').value='';
      goals=chosen?goals.filter(k=>k!==key):[...goals,key];select();
    }else if(b.id==='assistReview')review();
    else if(b.id==='assistEdit'){
      step(false);
      if($('assistWish').value)goals=[];
      select();$('assistWish').focus({preventScroll:true});
    }else if(level){strength=Number(level);render();}
    else if(index!==undefined){
      const i=Number(index);
      if(excluded.has(i))excluded.delete(i);else excluded.add(i);
      render();
      dialog.querySelector('[data-assist-band="'+i+'"]').focus({preventScroll:true});
    }else if(b.id==='assistUse'&&next){
      const current=E.snapshot(api.snapshot());
      if(JSON.stringify(current)!==JSON.stringify(base)||!api.load(next)){
        message('assistAlert',t('The draft changed. Reopen AI EQ.','Taslak değişti. YZ ile EQ’yu tekrar aç.'));
        $('assistUse').disabled=true;return;
      }
      close();
    }
  };
  dialog.oncancel=e=>{e.preventDefault();close();};
  return {open,close,back:close,isOpen:()=>dialog.open};
};
