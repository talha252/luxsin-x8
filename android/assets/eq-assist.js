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
  const D=window.X8Designer,E=window.X8CurveEditor;
  const labels={
    vocal_up:['Clearer vocals','Daha net vokal'],vocal_down:['Softer vocals','Yumuşak vokal'],
    bass_down:['Less bass','Daha az bas'],bass_up:['Deeper bass','Derin bas'],
    warmth_down:['Less low-mid haze','Daha temiz alt orta'],warmth_up:['More warmth','Daha sıcak'],
    treble_down:['Softer treble','Yumuşak tiz'],treble_up:['More air','Daha ferah'],
    sibilance_down:['Softer S sounds','Yumuşak S sesleri'],punch_up:['More punch','Daha vurucu']
  };
  const goal=k=>t(...labels[k]);
  let api,base,rate,goals,strength,excluded,next,priorFocus;
  function proposals(){
    // Validate the complete group first, including conflicting goals.
    D.create(api.device,goals,strength);
    const rows=goals.flatMap(key=>D.create(api.device,[key],strength).preset.filters.map(f=>
      ({key,delta:f.gain,target:f.fc,band:{...f,type:4},index:-1}))).sort((a,b)=>a.target-b.target);
    const fs=base.doc.filters;
    const free=new Set(fs.map((_,i)=>i).filter(i=>fs[i].type===4&&!fs[i].off));
    const use=(r,i)=>{
      r.index=i;
      free.delete(i);
      const old=fs[i];
      if(old.gain!==0){
        // Existing active bands keep their exact frequency and width.
        r.band={...old,gain:(Math.round(old.gain*10)+Math.round(r.delta*10))/10};
      }
    };
    for(const r of rows){
      const candidates=[...free].filter(i=>fs[i].fc===r.target);
      const i=candidates.find(i=>fs[i].q===r.band.q)??candidates[0];
      if(i!==undefined)use(r,i);
    }
    // Reserve destinations once, before the user toggles a proposal. Excluding
    // one row must never silently retarget another accepted change.
    let needed=fs.length+rows.filter(r=>r.index<0).length-10;
    for(const r of rows.filter(r=>r.index<0)){
      if(needed<=0&&fs.length!==1)break;
      const empty=[...free].find(i=>fs[i].gain===0);
      if(empty===undefined)break;
      use(r,empty);needed--;
    }
    // For a crowded bank use only a nearby broad peak within a quarter octave.
    const pairs=[];
    if(needed>0)for(const r of rows.filter(r=>r.index<0))for(const i of free){
      const distance=Math.abs(Math.log2(fs[i].fc/r.target));
      if(distance<=.25&&fs[i].q<=2)pairs.push({r,i,distance});
    }
    for(const {r,i} of pairs.sort((a,b)=>a.distance-b.distance)){
      if(needed<=0)break;
      if(r.index<0&&free.has(i)){use(r,i);needed--;}
    }
    return rows;
  }
  function compose(rows){
    const doc=clone(base.doc);
    let selected;
    rows.forEach((r,i)=>{
      if(excluded.has(i))return;
      const index=r.index<0?doc.filters.length:r.index;
      doc.filters[index]=r.band;
      if(selected===undefined)selected=index;
    });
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
    const source=old?t('Band ','Bant ')+(r.index+1):t('New','Yeni');
    const replacement=old&&(old.fc!==f.fc||old.q!==f.q);
    const description=source+' · '+f.fc+' Hz · Q '+decimal(f.q);
    let detail='';
    if(replacement)detail=t('Was ','Önce ')+old.fc+' Hz · Q '+decimal(old.q);
    else if(f.fc!==r.target)detail=t('Near ','Yakın hedef ')+r.target+' Hz';
    return '<button data-assist-band="'+i+'" aria-pressed="'+!excluded.has(i)+'">'+
      '<span class="eaCheck" aria-hidden="true"></span><span class="eaGoal">'+goal(r.key)+
      '<span>'+description+'</span>'+(detail?'<span>'+detail+'</span>':'')+'</span>'+
      '<span class="eaGains">'+(old?'<span>'+db(old.gain)+' →</span>':'')+db(f.gain)+' dB</span></button>';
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
  function select(){
    dialog.querySelectorAll('[data-assist-goal]').forEach(b=>
      b.setAttribute('aria-pressed',String(goals.includes(b.dataset.assistGoal))));
    $('assistReview').disabled=!goals.length&&!$('assistWish').value.trim();
    message('assistError');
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
      if(wish){
        const request=window.X8Intent.predict(wish);
        if(request.error)throw Error(request.error);
        goals=request.intents;
      }
      excluded.clear();
      render();
      step(true);
      $('assistEdit').focus({preventScroll:true});
    }catch(error){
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
      '<h2 id="assistTitle">'+t('AI EQ','YZ ile EQ')+'</h2><span>'+(api.device==='lyd5'?'LYD 5':'T5')+' · '+t('On device','Yerel')+'</span>'+
      '<button id="assistClose" aria-label="'+t('Close','Kapat')+'"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19"/></svg></button></div>'+
      '<div id="assistBody"><section id="assistGoals"><h3>'+label+'</h3>'+
      '<textarea id="assistWish" rows="2" autocomplete="off" maxlength="320" spellcheck="false" aria-label="'+label+'" placeholder="'+t('Clearer vocals and less bass masking','Daha net vokal, daha az bas')+'"></textarea>'+
      '<p id="assistError" role="alert" hidden></p>'+
      '<p class="eaHint">'+t('Or choose up to four goals','Ya da en fazla dört hedef seç')+'</p>'+
      '<div class="eaGoals">'+Object.keys(labels).map(k=>'<button data-assist-goal="'+k+'"><span aria-hidden="true" class="eaCheck"></span>'+goal(k)+'</button>').join('')+'</div></section>'+
      '<section id="assistChanges" hidden><div class="eaRow"><h3>'+t('Adjustments','Değişiklikler')+'</h3><button id="assistEdit">'+t('Edit goals','Hedefleri düzenle')+'</button></div>'+
      '<div class="eaStrength">'+[t('Gentle','Hafif'),t('Standard','Standart'),t('Strong','Güçlü')].map((l,i)=>'<button data-assist-strength="'+(i+1)+'">'+l+'</button>').join('')+'</div>'+
      '<div id="assistModel"><div class="eaLegend"><span>'+t('Draft','Taslak')+'</span><span>'+t('Proposed','Öneri')+'</span><span>'+
      (api.rate?'':'Ref. ')+decimal(rate/1000)+' kHz</span></div><svg id="assistPlot" role="img" aria-label="'+shape+'" viewBox="0 0 330 102"></svg>'+
      '<p>'+shape+'</p></div><div id="assistBands"></div></section></div>'+
      '<div class="eaFoot"><div id="assistStats" hidden><div>'+t('Preamp','Ön kazanç')+'<strong id="assistTrim"></strong></div><div>'+t('Modeled headroom','Tahmini pay')+'<strong id="assistMargin"></strong></div></div>'+
      '<p id="assistAlert" role="status" hidden></p><button id="assistReview">'+t('Review changes','Değişiklikleri incele')+'</button>'+
      '<button id="assistUse" hidden>'+t('Use in draft','Taslakta kullan')+'</button></div>';
    $('assistWish').oninput=()=>{goals=[];select();};
    $('assistWish').onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();if(!$('assistReview').disabled)review();}
    };
    select();step(false);dialog.showModal();
    return true;
  }
  dialog.onclick=e=>{
    const b=e.target.closest('button');
    if(!e.isTrusted||!dialog.open||!b||b.disabled||b.closest('[hidden]'))return;
    const {assistGoal:key,assistStrength:level,assistBand:index}=b.dataset;
    if(b.id==='assistClose')close();
    else if(key){
      const chosen=goals.includes(key);
      if(!chosen&&goals.length>=4){
        message('assistError',t('Choose up to four goals.','En fazla dört hedef seç.'));return;
      }
      $('assistWish').value='';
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
