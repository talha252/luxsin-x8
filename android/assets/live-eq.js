'use strict';
// A is always the selected, saved row. B is a local snapshot until a trusted
// listening tap. Polls only update the review and cannot send an EQ command.
window.X8LiveEq=function({$,ui,icon,esc,collection}){
  const dialog=document.createElement('dialog');
  dialog.id='liveEq';dialog.setAttribute('translate','no');dialog.setAttribute('aria-labelledby','liveEqTitle');
  document.body.append(dialog);
  const model=window.X8LiveModel, editor=window.X8CurveEditor;
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const clone=p=>JSON.parse(JSON.stringify(p));
  const valid=p=>p&&!p.invalid&&typeof p.name==='string'&&Array.isArray(p.filters);
  const local=p=>({...clone(p),autoPre:0,canDel:1});
  const current=()=>ui.view();
  const bankOf=v=>v.peq?.peq||[];
  const original=v=>bankOf(v)[v.peq?.peqSelect];
  const outputName=s=>s.output===2?'T5':s.output===0?'LYD 5':null;
  const groupOf=s=>s.output===2?'t5':s.output===0?'lyd5':null;
  const stamp=v=>JSON.stringify([v.ip,v.state.version,v.state.input,v.state.output,v.state.volume,
    v.state.dacGain,v.state.dacVolumeDirect,v.state.audioFormat,v.state.dsp_enable,
    v.state.audio_enable,v.state.peqEnable,v.state.peqSelect,v.state.msgCount,v.peq]);
  const tone=p=>JSON.stringify([p.preamp,p.autoPre,p.filters.map(f=>[f.type==='PEAKING'?4:f.type,f.fc,f.gain,f.q])]);
  let owner,timer,trigger,pending,manager,dispose,mode,review,route,choices,b,bKey,draft,prefer,notice,leaving;
  const heard=new Set();
  let last='',selected='',saved=false,editSent='';
  function resetTrial(){heard.clear();last='';saved=false;}
  function teardown(){
    dispose?.();dispose=null;manager=null;
  }
  function end(){
    clearInterval(timer);teardown();
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
    owner=pending=b=draft=choices=review=null;
  }
  function trusted(id,fn){
    $(id).onclick=e=>{
      if(!e.isTrusted||!e.currentTarget.isConnected||!dialog.open||owner!==current()||pending)return;
      fn();
    };
  }
  function requestExit(){
    if(pending)return;
    if(!owner.previewActive){end();return;}
    leaving=true;mode='ab';render();
  }
  function back(){
    if(!dialog.open)return false;
    if(pending)return true;
    if(mode==='edit'){mode='ab';resetTrial();render();}
    else if(!manager?.back())requestExit();
    return true;
  }
  dialog.oncancel=e=>{e.preventDefault();back();};
  function open(ai,slot){
    const v=current();
    if(!v.state||dialog.open||!v.connected||document.hidden)return;
    owner=v;trigger=document.activeElement;pending=null;leaving=false;route=v.state.output;
    resetTrial();notice=selected='';b=bKey=null;mode='ab';
    draft=ai&&ai.device===groupOf(v.state)?local(ai.preset):null;
    prefer=slot;
    if(ai&&!draft)notice=t('Draft skipped. It belongs to a different output. Check B before listening.',
      'Taslak başka çıkışa ait olduğu için atlandı. Dinlemeden önce B’yi kontrol et.');
    dialog.showModal();render();
    timer=setInterval(guard,400);
    if(!v.demo&&!v.peq&&!v.busy)ui.refresh();
  }
  function selectOptions(v){
    choices=new Map();
    const rows=bankOf(v),device=groupOf(v.state);
    if(draft)choices.set('draft',{label:t('Draft','Taslak'),preset:draft});
    rows.forEach((p,i)=>{
      if(i!==v.peq.peqSelect&&valid(p))choices.set('x'+i,{label:'X8',preset:p});
    });
    if(device)for(const item of collection.choices(device)){
      choices.set('p'+item.id,{label:t('Phone','Telefon'),preset:local(item.preset)});
    }
    choices.set('blank',{label:t('New','Yeni'),preset:local({name:t('Flat','Düz'),preamp:0,
      filters:[{type:4,fc:1000,gain:0,q:1}]})});
    if(!b){
      bKey=choices.has('draft')?'draft':choices.has('x'+prefer)?'x'+prefer:choices.keys().next().value;
      b=choices.get(bKey)?.preset;
    }
    if(b&&JSON.stringify(b)!==JSON.stringify(choices.get(bKey)?.preset)){
      bKey='copy';choices.set(bKey,{label:t('Copy','Kopya'),preset:b});
    }
    return Array.from(choices,([key,item])=>'<option value="'+esc(key)+'" '+(key===bKey?'selected':'')+'>'+
      esc(item.label+' · '+item.preset.name)+'</option>').join('');
  }
  function use(p,slot){
    const justHeard=mode==='edit'&&editSent===tone(p)&&owner.previewActive;
    draft=slot<0?clone(p):null;
    b=clone(p);bKey=draft?'draft':'x'+slot;
    notice='';leaving=false;resetTrial();
    if(justHeard){heard.add('b');last='b';}
    mode='ab';render();
  }
  function copyFor(v,manual){
    if(v.demo)return manual?v.demoBackup:v.demoSafety;
    try{return JSON.parse(window.X8.eqBackup(v.state.output,manual)||'null');}
    catch(_){return null;}
  }
  function snapshot(){
    const v=current();
    if(pending||!ui.canLiveEq()||stamp(v)!==review)return false;
    let ok=false;
    if(v.demo){v.demoBackup={at:Date.now(),bank:clone(v.peq)};ok=true;}
    else try{ok=window.X8.saveEqBackup(v.state.output,JSON.stringify(v.peq));}catch(_){}
    notice=ok?(v.demo?t('Demo copy saved in memory.','Demo kopyası bellekte.'):
      t('Phone backup saved for this output.','Bu çıkış telefona yedeklendi.')):
      t('Backup failed. Refresh the bank and check phone storage.','Yedeklenemedi. Listeyi yenile ve depolama alanını kontrol et.');
    render();return ok;
  }
  function canHear(v,p){
    return valid(p)&&model.playable(v.state,p)&&valid(original(v))&&model.playable(v.state,original(v));
  }
  function submit(op){
    const v=current();
    if(pending||!dialog.open||owner!==v||review!==stamp(v)||!ui.canLiveEq())return false;
    const temp=['audition','restore'].includes(op.op);
    if(temp&&!canHear(v,op.op==='audition'?op.preset:original(v)))return false;
    if(!temp&&v.previewActive)return false;
    pending=op;notice='';guard();
    if(ui.liveEq(op))return true;
    pending=null;guard();return false;
  }
  function result(v){
    const action=pending;
    pending=null;
    if(v.liveEqAction==='sent'){
      const a=action.op==='restore';
      last=a?'a':'b';heard.add(last);
      notice=v.demo?t('Simulated switch. No audio changes.','Demo geçişi. Ses değişmedi.'):
        (a?'A':'B')+t(' sent · Saved presets unchanged. Listen to confirm.',
                     ' gönderildi · Kayıtlı profiller değişmedi. Dinleyerek doğrula.');
      if(a&&leaving){end();return;}
      leaving=false;
    }else if(v.liveEqAction==='verified'){
      resetTrial();selected=action.op==='create'?action.preset.name:action.op==='rename'?action.name:'';
      notice=v.demo?t('Demo list updated in memory.','Demo listesi bellekte güncellendi.'):
        (action.op==='create'?t('New preset verified','Yeni profil doğrulandı')+' · '+selected:
        t('Preset list verified on X8.','Profil listesi X8’de doğrulandı.'));
      mode='presets';
    }else{
      resetTrial();leaving=false;
      const msg={
        backup:t('Could not save a recovery copy. No command sent.','Kurtarma kopyası kaydedilemedi. Komut gönderilmedi.'),
        changed:t('X8 changed. Check the refreshed list.','X8 değişti. Yeni listeyi kontrol et.'),
        invalid_data:t('Unsupported preset or settings. Check the bank and headroom.','Profil veya ayarlar desteklenmiyor. Listeyi ve ön kazancı kontrol et.'),
        unsupported:t('Firmware does not support this action.','Aygıt yazılımı bu işlemi desteklemiyor.')
      };
      notice=msg[v.liveEqAction]||t('No confirmation. Check the X8 before trying again.','Doğrulanamadı. Tekrar denemeden önce X8’i kontrol et.');
    }
    if(mode==='edit'){
      editSent=v.liveEqAction==='sent'?tone(action.preset):'';
      review=stamp(v);guard();return;
    }
    render();
  }
  function update(v,kind){
    if(!dialog.open)return;
    if(!v.connected||v!==owner||!v.state){end();return;}
    if(pending){
      if(kind==='liveEq'||v.liveEqAction==='unconfirmed')result(v);
      else guard();
      return;
    }
    if(kind==='pause'){
      resetTrial();notice=t('Paused. Recheck the selected preset before listening.','Duraklatıldı. Dinlemeden önce seçili profili kontrol et.');
    }
    if(review!==stamp(v)){
      editSent='';
      if(v.state.output!==route){
        route=v.state.output;draft=b=bKey=prefer=null;
        mode='ab';leaving=false;selected='';
        notice=t('Output changed. Choose B again.','Çıkış değişti. B’yi yeniden seç.');
      }
      resetTrial();
      if(mode==='edit'){
        // No device actions inside the editor. Keep unsaved local changes.
        review=stamp(v);guard();return;
      }
      render();return;
    }
    guard();
  }
  function guard(){
    if(!dialog.open)return;
    const v=current(),s=v.state;
    dispose?.update?.();
    if($('liveNotice').textContent!==notice)$('liveNotice').textContent=notice;
    $('liveNotice').hidden=!notice;
    const ready=!pending&&ui.canLiveEq()&&review===stamp(v);
    const play=ready&&canHear(v,original(v)),match=b&&valid(original(v))&&tone(original(v))===tone(b);
    if($('hearA')){
      $('hearA').disabled=!play;
      $('hearB').disabled=!play||!canHear(v,b)||match||leaving;
      $('chooseB').disabled=!!pending||leaving;
      $('saveB').disabled=!ready||!b||v.previewActive;
      $('editB').disabled=!!pending||!b||!editor.canEdit(b);
    }
    if($('pmConfirm')&&!pending)$('pmConfirm').disabled=!ready||v.previewActive;
    $('liveDone').disabled=!!pending;
    $('livePresets').disabled=!!pending||v.previewActive||mode==='edit';
    $('liveAB').disabled=!!pending||mode==='edit';
    $('liveRefresh').disabled=!!pending||v.busy;
    $('liveBody').inert=!!pending;
    let warning='';
    if(pending)warning=t('Checking X8…','X8 kontrol ediliyor…');
    else if(!outputName(s)||s.output===0&&s.dacVolumeDirect!==0)warning=t('Use headphones or variable XLR.','Kulaklık veya değişken XLR kullan.');
    else if(!v.demo&&!v.live)warning=t('Waiting for a fresh X8 reading.','X8’den yeni veri bekleniyor.');
    else if(!v.peq||!valid(original(v)))warning=t('Refresh to read the selected preset.','Seçili profili okumak için yenile.');
    else if(!ready)warning=t('Waiting for a complete, current preset list.','Tam ve güncel profil listesi bekleniyor.');
    else if(mode!=='presets'&&!play)warning=t('Listening needs PEQ, DSP and PCM up to 192 kHz.','Dinlemek için PEQ, DSP ve en fazla 192 kHz PCM gerekir.');
    else if(mode==='ab'&&b&&!canHear(v,b))warning=t('B is outside this sample rate.','B bu örnekleme hızına uygun değil.');
    else if(v.previewActive&&!leaving)warning=mode==='edit'?
      t('Preview may be active. Return to A/B to restore A.','Önizleme açık olabilir. A’ya dönmek için A/B testini aç.'):
      t('Preview may be active. Hear A before saving or leaving.','Önizleme açık olabilir. Kaydetmeden veya çıkmadan önce A’yı dinle.');
    else if(mode==='ab'&&match)warning=t('Same curve. Choose another B.','Aynı eğri. Başka bir B seç.');
    const hint=$('liveHint');
    if(hint.textContent!==warning)hint.textContent=warning;
    hint.hidden=!warning;
  }
  function graph(a,b,s){
    const hz=model.rate(s)||48000;
    const curves=[a,b].map(p=>window.X8EQ.response(p,hz));
    if(curves.some(c=>!c.points.length))return '<p>'+t('Response unavailable','Eğri hesaplanamadı')+'</p>';
    const x=f=>30+291*Math.log10(f/20)/3;
    const extent=Math.min(24,Math.max(6,Math.ceil(Math.max(...curves.flatMap(c=>c.points.map(p=>Math.abs(p[1]))))/3)*3));
    const y=db=>62-Math.max(-1,Math.min(1,db/extent))*51;
    const line=p=>p.map(([f,db],i)=>(i?'L':'M')+x(f).toFixed(2)+' '+y(db).toFixed(2)).join('');
    const clip=curves.some(c=>c.peakDb>.05);
    return '<svg class="livePlot" viewBox="0 0 336 140" role="img" aria-label="'+t('Modeled response with preamp','Ön kazanç dahil tahmini eğri')+'">'+
      [20,100,1000,10000,20000].map(f=>'<path d="M'+x(f)+' 10v105"/><text x="'+x(f)+'" y="131" text-anchor="middle">'+(f>999?f/1000+'k':f)+'</text>').join('')+
      [extent,0,-extent].map(db=>'<path d="M30 '+y(db)+'h291"/><text x="23" y="'+(y(db)+4)+'" text-anchor="end">'+db+'</text>').join('')+
      curves.map((c,i)=>'<path class="'+(i?'lineB':'lineA')+'" d="'+line(c.points)+'"/>').join('')+'</svg>'+
      '<div class="liveCaption"><span>'+t('Model incl. preamp','Ön kazanç dahil')+' · '+hz/1000+' kHz</span>'+
      '<span>'+t('Peak','Tepe')+' <b>'+curves[0].peakDb.toFixed(1)+'</b> / <em>'+curves[1].peakDb.toFixed(1)+'</em> dB</span></div>'+
      (clip?'<p class="liveExit">'+t('Peak above 0 dB. Full-scale signals may clip.','Tepe 0 dB üstünde. Tam seviyede kırpılma olabilir.')+'</p>':'');
  }
  function vote(choice){
    if(saved||heard.size!==2||!ui.canLiveEq()||review!==stamp(owner))return;
    const modelId=groupOf(owner.state),g=collection.get().data[modelId];
    const label=p=>p.name.slice(0,60).replace(/[\ud800-\udbff]$/,'').trim();
    const a=label(original(owner)),other=label(b);
    const row={a,b:a===other?other+' · B':other,at:Date.now(),choice,note:t('Live A/B','Canlı A/B')};
    saved=owner.demo||collection.listen(modelId,g.session,[row,...g.results].slice(0,32));
    notice=owner.demo?t('Demo vote only.','Demo oyu.'):saved?t('Preference saved to Listening history.','Tercih dinleme geçmişine kaydedildi.'):
      t('Could not save your preference.','Tercih kaydedilemedi.');
    render();
  }
  function edit(p){
    if(!editor.canEdit(p))return;
    mode='edit';manager=null;notice=editSent='';leaving=false;
    $('liveNotice').hidden=true;
    dispose=editor($('liveBody'),{preset:p,onDone:p=>use(p,-1),onCancel:back,
      canHear:p=>!pending&&ui.canLiveEq()&&review===stamp(owner)&&canHear(owner,p),
      onHear:p=>submit({op:'audition',preset:p})});
    dialog.scrollTop=0;guard();
  }
  function compare(v,body){
    const a=original(v),options=selectOptions(v);
    if(!b){body.textContent=t('Choose an editable preset.','Düzenlenebilir bir profil seç.');return;}
    const side=(p,id,letter,name)=>'<button id="'+id+'" aria-pressed="'+(last===letter)+'"><strong>'+name+
      '</strong><bdi>'+esc(p.name)+'</bdi><span>'+(p.autoPre?t('Auto','Oto'):esc(p.preamp)+' dB')+' · '+p.filters.length+t(p.filters.length===1?' band':' bands',' bant')+'</span></button>';
    body.innerHTML='<label for="chooseB">'+t('SOURCE B','B KAYNAĞI')+'</label><select id="chooseB">'+options+'</select>'+
      '<div class="liveSides">'+side(a,'hearA','a',leaving?t('Restore A & exit','A’ya dön ve çık'):t('Hear A','A’yı dinle'))+
      side(b,'hearB','b',t('Hear B','B’yi dinle'))+'</div>'+
      (leaving?'<p class="liveExit">'+t('Leaving without A may keep the temporary EQ playing.','A’ya dönmeden çıkarsan geçici EQ çalmaya devam edebilir.')+'</p>'+
        '<div class="liveButtons"><button id="liveStay">'+t('Stay','Kal')+'</button><button id="liveLeave">'+t('Leave anyway','Yine de çık')+'</button></div>':'')+
      graph(a,b,v.state)+
      '<div class="liveButtons"><button id="editB">'+icon('mix')+t('Edit B','B’yi düzenle')+'</button>'+
      '<button id="saveB">'+t('Save B as new','B’yi yeni kaydet')+'</button></div>'+
      (!editor.canEdit(b)?'<p class="liveInfo">'+t('Edit supports manual peak filters.','Yalnızca manuel tepe filtreleri düzenlenebilir.')+'</p>':'')+
      (heard.size===2&&!saved?'<p class="liveInfo">'+t('Which did you prefer?','Hangisini tercih ettin?')+'</p>'+
      '<div class="liveButtons"><button id="votea">A</button><button id="votetie">'+t('Tie','Eşit')+'</button><button id="voteb">B</button></div>':'')+
      '<p class="liveInfo">'+(v.demo?t('Demo only · No X8 traffic, sound or saved history.','Demo · X8 bağlantısı, ses ve kalıcı kayıt yok.'):
      t('A is the selected X8 preset. Levels may differ. Listen to confirm each switch. The X8 only reports saved settings.',
        'A, X8’de seçili profildir. Ses düzeyleri değişebilir. X8 geçici eğriyi bildirmez.'))+'</p>';
    $('chooseB').onchange=e=>{
      if(!e.isTrusted||pending)return;
      const key=e.target.value;
      if(choices.has(key)){bKey=key;b=choices.get(key).preset;resetTrial();notice='';render();}
    };
    trusted('hearA',()=>submit({op:'restore'}));
    trusted('hearB',()=>submit({op:'audition',preset:b}));
    trusted('editB',()=>edit(b));
    trusted('saveB',()=>{mode='presets';notice=selected='';render(true);});
    if(leaving){
      trusted('liveStay',()=>{leaving=false;render();});
      trusted('liveLeave',end);
    }
    if($('votea'))for(const key of ['a','tie','b'])trusted('vote'+key,()=>vote(key));
  }
  function render(openSave=false){
    const v=current(),s=v.state;
    if(!dialog.open||!s)return;
    teardown();review=stamp(v);
    if(v.previewActive)mode='ab';
    dialog.innerHTML='<div class="liveHeader"><h2 id="liveEqTitle">'+t('Live EQ','Canlı EQ')+'</h2>'+
      '<span>'+(v.demo?'Demo · ':'')+esc(outputName(s)||'—')+'</span>'+
      '<button id="liveRefresh" aria-label="'+t('Refresh','Yenile')+'" '+(v.demo?'hidden':'')+'>'+icon('refresh')+'</button>'+
      '<button id="liveDone">'+t('Done','Bitti')+'</button></div>'+
      '<div class="liveTabs"><button id="liveAB" aria-pressed="'+(mode==='ab')+'">'+t('A/B test','A/B testi')+'</button>'+
      '<button id="livePresets" aria-pressed="'+(mode==='presets')+'">'+t('Presets','Profiller')+' · '+bankOf(v).length+'</button></div>'+
      '<p id="liveNotice" role="status" '+(!notice?'hidden':'')+'>'+esc(notice)+'</p><p id="liveHint" role="status"></p><div id="liveBody"></div>';
    trusted('liveDone',requestExit);
    trusted('liveRefresh',()=>ui.refresh());
    trusted('liveAB',()=>{mode='ab';leaving=false;notice='';render();});
    trusted('livePresets',()=>{mode='presets';notice=selected='';render();});
    const body=$('liveBody');
    if(!valid(original(v))||!outputName(s)){
      if(v.previewActive&&leaving){
        body.innerHTML='<button id="liveLeave">'+t('Leave without restoring A','A’ya dönmeden çık')+'</button>';
        trusted('liveLeave',end);
      }
    }else if(mode==='presets'){
      manager=window.X8PresetManager(body,{bank:v.peq,state:s,draft:b,backup:copyFor(v,true),safety:copyFor(v,false),
        choose:use,edit,submit,snapshot,openSave,selectedName:selected});
    }else compare(v,body);
    dialog.scrollTop=0;guard();
  }
  return {open,back,update};
};

