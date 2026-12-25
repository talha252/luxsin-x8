'use strict';
// One editing session owns an immutable A, an editable B and a verified X8
// selection. Temporary audio and the saved selection are independent states.
window.X8Workbench=function({$,ui,icon,collection,setup,tutorial}){
  const dialog=document.createElement('dialog'), model=window.X8LiveModel;
  dialog.id='eqWorkbench';
  dialog.setAttribute('translate','no');
  dialog.setAttribute('aria-labelledby','wbTitle');
  document.body.append(dialog);
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const copy=o=>JSON.parse(JSON.stringify(o));
  const active=v=>v.peq?.peq?.[v.peq.peqSelect];
  const valid=p=>!!(p&&!p.invalid&&typeof p.name==='string'&&Array.isArray(p.filters));
  const route=s=>JSON.stringify([s.version,s.input,s.output,s.dacGain,s.dacVolumeDirect]);
  const group=s=>s.output===2?'t5':s.output===0?'lyd5':null;
  const same=(a,b)=>valid(a)&&valid(b)&&model.same(a,b);
  const signature=p=>p?JSON.stringify([p.preamp,p.filters.map(f=>[f.type,f.fc,f.gain,f.q])]):'';
  const stamp=v=>JSON.stringify([v.state,v.peq,signature(edit),source,v.previewActive,dispose?.selected?.()]);
  const reviewing=()=>$('eqSetup')?.open||$('eqTutorial')?.open||assist?.isOpen()||hist?.isOpen();
  const view=()=>ui.view();
  const session=()=>dialog.open&&owner===view()&&!document.hidden&&!reviewing()&&!gesturing;
  const say=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
  let owner,focus,timer,binding,initial,origin,selected,expected,dispose,source,sources,previousRate;
  let pending,confirm,edit,dirty,baseline,live,heard,notice,interrupted,loading,draftDevice;
  let gesturing=false,heardPreview=false,stale=false;
  let hist,assist,blind,gear;
  // History belongs to the opening output. A later route change must never
  // give an imported draft access to that output's snapshots or autosave.
  const wrongProfile=v=>source==='draft'&&(draftDevice!==gear||draftDevice!==group(v.state));
  const needsRestore=v=>v.previewActive&&(!heard||interrupted);
  function trackSelection(v){
    selected=copy(active(v));
    expected=copy(v.peq.peq);
  }
  function bindHistory(v){
    hist?.destroy();
    hist=gear?window.X8History(v,selected):null;
    const current=dispose?.snapshot();
    if(current)hist?.observe(current,false);
  }
  function unchanged(v){
    return !!(origin&&route(v.state)===binding&&same(active(v),selected)&&
      expected.length===v.peq.peq.length&&expected.every((p,i)=>same(p,v.peq.peq[i])));
  }
  const ready=v=>session()&&!pending&&!wrongProfile(v)&&unchanged(v)&&ui.canLiveEq();
  const play=(v,p)=>valid(p)&&model.playable(v.state,p);
  const changed=()=>baseline?signature(edit)!==baseline:dirty;
  const returned=()=>selected&&!same(selected,origin);
  const band=bandComparison();
  function interruptTools(){
    dispose?.exitFullscreen();
    assist?.close();hist?.close();
    if(blind?.isOpen())blind.interrupt();
    band.interrupt();
  }
  // Audition copies only. The draft, gain, trim, saved bank and undo stack
  // stay untouched. Back restores the saved slot after a successful preview.
  function bandComparison(){
    const panel=document.createElement('dialog');
    panel.id='bandListen';panel.setAttribute('translate','no');
    panel.setAttribute('aria-labelledby','bandTitle');document.body.append(panel);
    let trial;
    const actions=['bandFull','bandOut','bandSolo'];
    function paint(message){
      if(!trial)return;
      say('bandStatus',message);
      for(const id of actions){
        $(id).disabled=!!(trial.stop||trial.wait||trial.neutral);
        press(id,trial.hearing===id);
      }
      $('bandDone').disabled=!!trial.wait;
      say('bandDone',trial.hearing&&!trial.stop?t('Restore & close','Geri al ve kapat'):t('Done','Bitti'));
    }
    function close(){
      if(!trial)return;
      trial=null;panel.close();panel.replaceChildren();guard();
    }
    function interrupt(){
      if(!trial)return;
      trial.stop=true;trial.wait=null;trial.hearing=null;heard='';
      paint(t('Interrupted. Check the X8 and restore Original if needed.',
        'Kesildi. X8’i kontrol et. Gerekirse Orijinal’e dön.'));
    }
    function result(ok,active){
      if(!trial)return;
      if(!ok||!trial.wait||active===(trial.wait==='restore')){interrupt();return;}
      if(!active){notice=t('Saved selection sent.','Kayıtlı seçim gönderildi.');close();return;}
      trial.hearing=trial.wait;trial.wait=null;
      paint(owner.demo?t('Silent demo. No audio sent.','Sessiz demo. Ses gönderilmedi.'):
        t('Temporary EQ sent. Listen to compare.','Geçici EQ gönderildi. Dinleyip karşılaştır.'));
    }
    function audition(id){
      const v=view();
      if(!trial||trial.wait||trial.stop)return;
      const restore=id==='restore';
      if(!ready(v)||!play(v,selected)||model.rate(v.state)!==trial.rate||
          !restore&&!play(v,trial[id])||v.previewActive!==!!trial.hearing){interrupt();return;}
      trial.wait=id;paint(t('Checking X8…','X8 kontrol ediliyor…'));
      const op=restore?{op:'restore'}:{op:'audition',preset:copy(trial[id])};
      if(!send(v,op,null,'band'))interrupt();
    }
    function back(){
      if(!trial)return false;
      if(!trial.wait){if(trial.hearing&&!trial.stop)audition('restore');else close();}
      return true;
    }
    panel.oncancel=e=>{e.preventDefault();back();};
    function open(v){
      const i=dispose?.snapshot()?.selected,f=edit?.filters[i];
      if(!f||trial||!ready(v)||!play(v,edit)||!play(v,selected)||v.previewActive)return;
      live=false;notice='';guard();
      trial={bandFull:copy(edit),bandOut:copy(edit),bandSolo:copy(edit),rate:model.rate(v.state),neutral:f.gain===0};
      trial.bandOut.filters[i].gain=0;
      trial.bandSolo.filters=[copy(f)];
      panel.lang=window.X8Locale.get();
      panel.innerHTML='<div class="bandHeading">'+icon('hp')+'<h2 id="bandTitle">'+t('Band ','Bant ')+(i+1)+'</h2></div>'+
        '<div class="bandFilter"><strong>'+f.fc+' Hz</strong><span>'+(f.gain>0?'+':'')+f.gain+' dB</span><span>Q '+f.q+'</span></div>'+
        '<div class="bandChoices"><button id="bandFull">'+t('With band','Bant açık')+'</button>'+
        '<button id="bandOut">'+t('Without band','Bant kapalı')+'</button></div>'+
        '<button id="bandSolo">'+icon('activity')+t('Only this filter','Yalnızca bu filtre')+'</button>'+
        '<p id="bandStatus" role="status"></p><button id="bandDone"></button>';
      for(const id of [...actions,'bandDone']){
        let down;
        $(id).onpointerdown=e=>{down=e.isTrusted&&e.isPrimary?stamp(view()):null;};
        $(id).onpointercancel=()=>{down=null;};
        $(id).onclick=e=>{
          if(!e.isTrusted||!trial||!panel.open||trial.wait)return;
          if(e.detail&&down!==stamp(view())){paint(t('State changed. Tap again.','Durum değişti. Yeniden dokun.'));return;}
          if(id==='bandDone')back();else if(!trial.neutral)audition(id);
        };
      }
      paint(trial.neutral?t('This band is bypassed or has zero gain. Choose an active band.',
        'Bant kapalı veya kazanç sıfır. Etkin bir bant seç.'):
        t('Compare the full draft with this band bypassed, or hear this filter alone. Preamp stays at ',
          'Bandı açıp kapat veya yalnız bu filtreyi dinle. Sabit ön kazanç ')+edit.preamp+' dB.');
      panel.showModal();
    }
    return {open,back,result,interrupt,close};
  }
  function makeTools(){
    const make=(id,glyph,en,tr)=>'<button id="'+id+'" aria-label="'+t(en,tr)+'" aria-haspopup="dialog">'+
      icon(glyph)+'<span>'+t(en,tr)+'</span></button>';
    return '<div class="wbTools">'+make('wbAssist','spark','AI EQ','YZ ile EQ')+
      make('wbBand','hp','Band','Bant')+make('wbBlind','blindVote','Blind A/B','Kör A/B')+
      make('wbHistory','historyMark','History','Geçmiş')+'</div>';
  }
  function shell(){
    dialog.lang=window.X8Locale.get();
    dialog.innerHTML=
      '<div class="wbTop"><div><h2 id="wbTitle">'+t('EQ Studio','EQ Stüdyosu')+'</h2><span id="wbRoute"></span></div>'+
      '<button id="wbLearn" aria-haspopup="dialog" aria-label="'+t('EQ tutorial','EQ rehberi')+'">'+icon('learn')+'</button>'+
      '<button id="wbRefresh" aria-label="'+t('Refresh X8','X8’i yenile')+'">'+icon('refresh')+'</button>'+
      '<button id="wbClose">'+t('Done','Bitti')+'</button></div>'+
      '<section class="wbContent"><div class="wbInfo"><span id="wbState"></span><bdi id="wbName" translate="no"></bdi></div>'+
      '<div class="wbPicker"><select id="wbSource" aria-label="'+t('Edit a copy of','Kopyasını düzenle')+'"></select>'+
      '<button id="wbLive" aria-pressed="false"><i></i>'+t('Live','Canlı')+'</button></div>'+
      makeTools()+'<div class="wbCanvas" id="wbCanvas"></div></section>'+
      '<div class="wbFoot"><div class="wbAlert" id="wbAlert" hidden><p id="wbQuestion"></p>'+
      '<div><button id="wbStay">'+t('Keep editing','Düzenlemeye dön')+'</button><button id="wbDiscard"></button></div></div>'+
      '<div class="wbNote"><p id="wbStatus" role="status"></p><button id="wbEnable" hidden>'+t('Enable PEQ','PEQ’yu aç')+'</button></div>'+
      '<div class="wbListen"><button id="wbOriginal"><b>A</b><span id="wbOriginalText">'+t('Original','Orijinal')+'</span></button>'+
      '<button id="wbEdited"><b>B</b>'+t('Edited','Düzenlenen')+'</button></div>'+
      '<div class="wbCommit"><button id="wbReturn" hidden>'+t('Return to original','Orijinale dön')+'</button>'+
      '<button id="wbApply">'+icon('layers')+'<span>'+t('Apply on X8','X8’e uygula')+'</span></button></div></div>';
    function action(id,run,check=false){
      const button=$(id);
      let down=null;
      button.onpointerdown=e=>{down=e.isTrusted&&e.isPrimary?stamp(view()):null;};
      button.onpointercancel=()=>{down=null;};
      button.onclick=e=>{
        if(!e.isTrusted||!session()||pending||button.disabled||button.hidden||blind?.isOpen()||
           (confirm&&!['wbDiscard','wbStay'].includes(id)))return;
        const start=down;down=null;
        if(check&&e.detail&&start!==stamp(view())){
          notice=t('Settings changed. Check and tap again.','Ayarlar değişti. Kontrol edip tekrar dokun.');guard();return;
        }
        run(view());
      };
    }
    action('wbClose',back);
    action('wbLearn',v=>{
      if(v.previewActive||typeof tutorial!=='function')return;
      live=false;notice='';guard();tutorial();
    });
    action('wbRefresh',v=>{
      live=false;notice='';if(!v.demo){ui.refresh();ui.eq(true);}guard();
    });
    action('wbOriginal',v=>{
      // After Apply, A can be a different curve from the saved selection.
      // Recovery must restore the selected row without starting a new preview.
      if(needsRestore(v)&&returned()){
        if(play(v,selected))send(v,{op:'restore'});
      }else listen(v,'a');
    },true);
    action('wbEdited',v=>listen(v,'b'),true);
    action('wbAssist',()=>{
      live=false;notice='';guard();
      assist.open({device:source==='draft'?draftDevice:gear,rate:previousRate,
        snapshot:()=>dispose.snapshot(),load:snap=>dispose.load(snap),onClose:guard});
    });
    action('wbHistory',()=>{
      live=false;notice='';guard();
      hist.open(dispose,()=>{live=false;guard();});
    });
    action('wbBlind',v=>request(v,'blind'),true);
    action('wbBand',v=>request(v,'band'),true);
    action('wbLive',()=>{
      live=!live;
      notice=live?t('Lift to preview · Tap B after typing.','Bırakınca dinle · Sayı girince B’ye dokun.'):'';
      guard();
    },true);
    action('wbApply',v=>request(v,'review'),true);
    action('wbEnable',v=>{
      if(!ready(v)||v.demo||v.previewActive||v.peq.peqEnable!==0)return;
      live=false;
      setup({editor:true,device:group(v.state),saved:true,preset:copy(selected),original:copy(selected)},()=>{
        notice='';guard();
      });
    },true);
    action('wbReturn',v=>request(v,'return'),true);
    action('wbStay',()=>{confirm=null;guard();});
    action('wbDiscard',v=>{const next=confirm;confirm=null;
      if(next==='close'&&v.previewActive&&(!ready(v)||!play(v,selected)))end();else request(v,next);},true);
    $('wbSource').onchange=e=>{
      const next=e.target.value;e.target.value=source;
      if(!e.isTrusted||!session()||pending||confirm||!sources.has(next)||next===source)return;
      if(changed()||owner.previewActive)ask(next);else choose(next);
    };
  }
  function addSource(key,p,label){
    if(!valid(p))return;
    const row=document.createElement('option');
    row.value=key;row.textContent=label+' · '+p.name;
    sources.set(key,copy(p));$('wbSource').append(row);
  }
  function initialize(v){
    if(!valid(active(v))||route(v.state)!==binding)return;
    origin=copy(active(v));trackSelection(v);
    sources=new Map();
    addSource('original',origin,t('Edit','Düzenle'));
    expected.forEach((p,i)=>{if(i!==v.peq.peqSelect)addSource('x'+i,p,'X8');});
    let first='original';
    if(initial?.preset){
      if(initial.saved){
        first=[...sources].find(([,p])=>same(p,initial.preset))?.[0];
        if(!first){
          notice=t('That preset changed. Showing the X8 selection.','Profil değişti. X8 seçimi gösteriliyor.');
          first='original';
        }
      }else if(valid(initial.preset)){
        first='draft';draftDevice=initial.device;
        addSource(first,initial.preset,initial.phoneId?t('Phone','Telefon'):t('Draft','Taslak'));
      }
    }
    const device=group(v.state);
    gear=device;
    bindHistory(v);
    if(device)for(const row of collection.choices(device)){
      if(initial?.device===device&&initial.phoneId===row.id)continue;
      addSource('p'+row.id,row.preset,t('Phone','Telefon'));
    }
    addSource('flat',{name:t('Flat','Düz'),autoPre:0,preamp:0,canDel:1,filters:[]},t('New','Yeni'));
    initial=null;
    choose(first);
  }
  function choose(key,manual=null){
    hist?.start();
    dispose?.();dispose=null;
    const preset=manual||sources.get(key),canvas=$('wbCanvas');
    if(source)notice='';
    source=key;live=gesturing=dirty=false;baseline=edit=null;heard='';
    $('wbSource').value=source;
    canvas.replaceChildren();
    if(!window.X8CurveEditor.canEditUnified(preset)){
      const p=document.createElement('p');
      p.className='wbUnsupported';
      const converted=window.X8CurveEditor.manualCopy(preset);
      p.textContent=(preset.autoPre===1?
        t('This preset uses automatic preamp.','Bu profil otomatik ön kazanç kullanıyor.'):
        t('This curve needs unsupported filters, precision or shelf Q above 0.71.',
          'Filtre türü, hassasiyeti veya 0,71 üzeri raf Q değeri desteklenmiyor.'))+' '+
        (converted?t('Keep the filters and edit a separate manual copy. Loudness may differ.',
          'Filtreleri koruyup ayrı bir manuel kopya düzenle. Ses düzeyi değişebilir.'):
          t('The original stays intact. Pick another source or a new flat curve above.',
            'Orijinal korundu. Yukarıdan başka bir profil ya da yeni düz eğri seç.'));
      canvas.append(p);
      if(converted){
        const button=document.createElement('button');
        button.id='wbManual';button.textContent=t('Edit a manual copy','Manuel kopya düzenle')+' · '+
          String(converted.preamp).replace('-','−').replace('.',t('.',','))+' dB';
        button.onclick=e=>{
          if(e.isTrusted&&session()&&!pending&&!confirm&&source===key)choose(key,converted);
        };
        canvas.append(button);
      }
    }else{
      previousRate=model.rate(owner.state)||null;
      dispose=window.X8CurveEditor(canvas,{
        preset:copy(preset),original:copy(origin),rate:previousRate,
        onChange(p,modified,moving,snapshot){
          if(!dialog.open)return;
          gesturing=!!moving;
          if(!moving&&signature(p)!==signature(edit))notice='';
          edit=p;dirty=modified||!!manual;
          if(!moving&&snapshot&&!wrongProfile(owner))hist?.observe(snapshot,changed());
          guard();
        },
        onCommit(p,releasedAt){
          if(!session()||!live||confirm||pending||!p||!edit||signature(p)!==signature(edit))return;
          const v=view();
          if(!ready(v)||!play(v,edit)||!play(v,selected)){
            dispose?.exitFullscreen();
            live=false;notice=t('Preview paused. Tap Edited when ready.','Dinleme durdu. Hazır olunca Düzenlenen’e dokun.');guard();return;
          }
          listen(v,'b',releasedAt);
        }
      });
    }
    $('wbCanvas').parentElement.scrollTop=0;guard();
  }
  // All writes start with a foreground user action. Only a confirmed restore
  // can continue that same action to a review, a return, or a clean exit.
  function send(v,op,next=null,side='',releasedAt){
    if(!ready(v)||needsRestore(v)&&op.op!=='restore')return false;
    pending={op,next,side,tone:signature(edit)};
    notice='';
    if(ui.liveEq(op,releasedAt))return true;
    dispose?.exitFullscreen();
    pending=null;live=false;notice=t('Check the X8 and try again.','X8’i kontrol edip tekrar dene.');guard();
    return false;
  }
  function listen(v,side,releasedAt){
    if(!ready(v)||confirm)return;
    const p=side==='a'?origin:edit;
    if(!play(v,p)||!play(v,selected))return;
    const restore=side==='a'&&!returned()||side==='b'&&model.target(v.peq,{editor:true,preset:p})?.slot===v.peq.peqSelect;
    if(restore)send(v,{op:'restore'},null,side,releasedAt);
    else send(v,{op:'audition',preset:copy(p)},null,side,releasedAt);
  }
  function request(v,next){
    live=false;
    if(v.previewActive){
      if(!ready(v)||!play(v,selected)){
        notice=t('Preview may still be active. Check the X8.','Önizleme sürüyor olabilir. X8’i kontrol et.');
        guard();return;
      }
      send(v,{op:'restore'},next);
    }else complete(v,next);
  }
  function complete(v,next){
    if(!session())return;
    if(next==='band'){band.open(v);return;}
    if(next==='blind'){
      if(edit&&ready(v)&&!v.previewActive&&play(v,edit)&&play(v,origin)&&play(v,selected)){
        notice='';
        blind.open({original:copy(origin),edited:copy(edit),device:gear,rate:model.rate(v.state),demo:v.demo});
      }
      guard();return;
    }
    if(changed()&&(next==='close'||sources?.has(next))&&!wrongProfile(v))hist?.discardCurrent();
    if(next==='close'){end();return;}
    if(sources?.has(next)){choose(next);return;}
    if(!ready(v)||v.previewActive){guard();return;}
    if(next==='return'){
      const slot=v.peq.peq.findIndex(p=>same(p,origin));
      if(slot>=0&&slot!==v.peq.peqSelect)send(v,{op:'select',slot});
    }else if(next==='review'&&edit&&!v.demo){
      const applied=signature(edit);
      const opened=setup({editor:true,preset:copy(edit),device:group(v.state),original:copy(selected)},row=>{
        if(!session())return;
        const now=view();
        if(row&&route(now.state)===binding&&same(active(now),row)){
          trackSelection(now);baseline=applied;heard='';hist?.discardCurrent();bindHistory(now);
          if(![...sources].some(([key,p])=>(key==='original'||key.startsWith('x'))&&same(p,row)))
            addSource('xNew'+sources.size,row,'X8');
          notice=t('Selection verified on X8.','Seçim X8’de doğrulandı.');
        }else notice='';
        guard();
      });
      if(!opened)notice=t('Refresh the X8 before applying.','Uygulamadan önce X8’i yenile.');
      guard();
    }
  }
  function finish(v){
    const job=pending;pending=null;
    if(!session()||!job)return;
    if(job.side==='blind'||job.side==='band'){
      const success=v.liveEqAction==='sent'&&unchanged(v)&&model.rate(v.state)===previousRate;
      interrupted=!success;heard=success&&v.previewActive?job.side:'';
      heardPreview=v.previewActive;
      (job.side==='blind'?blind:band).result(success,v.previewActive);
      guard();return;
    }
    if(job.op.op==='select'&&v.liveEqAction==='verified'&&same(active(v),origin)&&route(v.state)===binding){
      trackSelection(v);baseline=signature(origin);bindHistory(v);
      heard='';notice=t('Original selection verified.','Orijinal seçim doğrulandı.');
    }else if(v.liveEqAction==='sent'&&unchanged(v)){
      interrupted=false;
      heard=job.side==='b'?job.tone:job.side==='a'?'original':'';
      heardPreview=v.previewActive;
      notice=v.demo?t('Silent demo. No audio sent.','Sessiz demo. Ses gönderilmedi.'):
        !job.side?t('Saved selection sent.','Kayıtlı seçim gönderildi.'):
        job.side==='b'?t('Edited curve sent. Listen to confirm.','Düzenlenen eğri gönderildi. Dinleyerek kontrol et.'):
        t('Original sent. Listen to confirm.','Orijinal gönderildi. Dinleyerek kontrol et.');
      if(job.next&&job.op.op==='restore'&&!v.previewActive)complete(v,job.next);
    }else{
      live=false;heard='';interrupted=true;
      dispose?.exitFullscreen();
      notice=t('Change unconfirmed. Refresh and check the X8.','Değişiklik doğrulanamadı. Yenile ve X8’i kontrol et.');
    }
    guard();
  }
  function ask(next){
    live=false;confirm=next;
    guard();$('wbStay').focus({preventScroll:true});
  }
  function back(){
    if(!dialog.open)return false;
    if(assist?.back()||hist?.back()||blind?.back()||band.back())return true;
    if(pending||reviewing()||dispose?.closeOptions?.())return true;
    if(gesturing){dispose?.cancelGesture?.();return true;}
    if(confirm){confirm=null;guard();return true;}
    if(owner.previewActive||changed())ask('close');
    else end();
    return true;
  }
  function end(){
    clearInterval(timer);
    assist?.close();hist?.destroy();hist=null;
    blind?.close();band.close();
    dispose?.();dispose=null;
    gesturing=false;
    dialog.close();dialog.replaceChildren();
    if(focus?.isConnected)focus.focus({preventScroll:true});
    owner=origin=expected=edit=selected=sources=initial=source=focus=pending=confirm=baseline=null;
  }
  function askLeave(temporary,canRestore){
    const leave=confirm==='close',abandon=temporary&&!canRestore;
    say('wbQuestion',abandon?t('Preview may still be active. Leaving cannot restore the X8.',
      'Önizleme sürüyor olabilir. Çıkış X8’i geri yükleyemez.'):
      temporary?t('Restore the saved sound and discard edits?','Kayıtlı sese dönüp değişiklikleri sil?'):
        t('Discard unsaved edits?','Kaydedilmemiş değişiklikler silinsin mi?'));
    say('wbDiscard',abandon?t('Leave anyway','Yine de çık'):temporary?t('Restore & discard','Geri al ve sil'):
      leave?t('Discard','Vazgeç'):t('Switch draft','Taslağı değiştir'));
    $('wbDiscard').disabled=abandon&&!leave;
  }
  // First matching condition wins. A warning marks states that block listening.
  function statusMessage(v,{ok,demo,temporary,unsafePreview,moved}){
    const s=v.state;
    let message=notice,warning=false;
    if(pending)message=t('Checking X8…','X8 kontrol ediliyor…');
    else if(moved){
      warning=true;
      message=t('Output or preset changed. Draft kept here. Reopen to start from the new selection.',
        'Çıkış veya profil değişti. Taslak burada korunuyor. Yeni seçim için yeniden aç.');
    }else if(!demo&&!v.live||v.eqError){
      warning=true;message=t('X8 unavailable. Refresh before listening.','X8’e ulaşılamıyor. Dinlemeden önce yenile.');
    }else if(!origin)message=loading?t('Reading presets…','Profiller okunuyor…'):
      t('No readable selection. Refresh the X8.','Okunabilir seçim yok. X8’i yenile.');
    else if(wrongProfile(v)){
      warning=true;message=draftDevice==='t5'?
        t('T5 draft. Local editing only on this output.','T5 taslağı. Bu çıkışta yalnızca yerel düzenleme.'):
        t('LYD 5 draft. Local editing only on this output.','LYD 5 taslağı. Bu çıkışta yalnızca yerel düzenleme.');
    }else if(unsafePreview){
      warning=true;message=!play(v,selected)?
        t('Preview unconfirmed. Check PEQ, DSP and the signal on the X8 before restoring.',
          'Önizleme doğrulanamadı. Geri almadan önce X8’de PEQ, DSP ve sinyali kontrol et.'):
        returned()?
        t('Preview unconfirmed. Tap Restore to return to the saved selection.',
          'Önizleme doğrulanamadı. Kayıtlı seçime dönmek için Geri al’a dokun.'):
        t('Preview unconfirmed. Tap Original to restore the saved curve.',
        'Önizleme doğrulanamadı. Kayıtlı eğri için Orijinal’e dokun.');
    }else if(!group(s)||s.output===0&&s.dacVolumeDirect!==0){
      warning=true;message=t('Editing only. Use variable XLR or headphones.','Yalnızca düzenleme. Değişken XLR veya kulaklık kullan.');
    }else if(s.peqEnable!==1||!play(v,selected)||edit&&!play(v,edit)){
      warning=true;message=s.peqEnable===0?t('Enable PEQ to preview.','Dinlemek için PEQ’yu aç.'):
        t('Check DSP, PCM rate and band frequencies to listen.','Dinlemek için DSP, PCM hızı ve bant frekanslarını kontrol et.');
    }else if(!ok&&!gesturing&&!v.eqLoading&&!v.busy&&!loading)message=t('Refresh to check the preset list.','Profil listesini kontrol etmek için yenile.');
    else if(!message)message=demo?t('Silent demo · Changes stay on this phone.','Sessiz demo · Değişiklikler telefonda kalır.'):
      temporary?t('Temporary preview. Saved presets unchanged.','Geçici önizleme. Profiller değişmedi.'):
      live?t('Live on · Release a point to preview.','Canlı açık · Dinlemek için noktayı bırak.'):
      t('Local draft · Tap Edited to listen.','Yerel taslak · Dinlemek için Düzenlenen’e dokun.');
    return {message,warning};
  }
  function guard(){
    if(!dialog.open||reviewing())return;
    const v=view(),s=v.state;
    if(v!==owner||!s)return;
    const ok=ready(v),demo=v.demo,match=unchanged(v);
    const temporary=v.previewActive;
    if(!pending&&heard&&(temporary!==heardPreview||!play(v,selected))){
      heard=notice='';live=false;
    }
    const unsafePreview=needsRestore(v);
    const canListen=ok&&play(v,selected)&&play(v,origin);
    const canEdit=canListen&&play(v,edit)&&!unsafePreview;
    const canRestore=ok&&play(v,selected);
    const routeChanged=route(s)!==binding;
    const foreign=origin&&active(v)&&!match;
    if(routeChanged||foreign||!v.live&&!demo||!play(v,selected)||unsafePreview&&!pending)live=false;
    const title=s.output===2?'T5':s.output===0?'LYD 5':s.output===1?'RCA':'X8';
    const mode=s.peqEnable===0?t('PEQ off','PEQ kapalı'):s.audio_enable===0||s.dsp_enable===0?
      t('Bypass','Devre dışı'):s.peqEnable===1?t('PEQ on','PEQ açık'):'PEQ —';
    say('wbRoute',(demo?'Demo · ':'')+title+' · '+mode);
    say('wbState',t('ON X8','X8’DE'));
    say('wbName',valid(active(v))?active(v).name:'—');
    $('wbName').parentElement.hidden=source==='original'&&match&&!returned();
    $('wbRefresh').hidden=demo;
    $('wbLearn').hidden=typeof tutorial!=='function';
    $('wbLearn').disabled=!!(gesturing||pending||confirm||temporary);
    $('wbRefresh').disabled=!!(gesturing||pending||confirm||v.eqLoading);
    $('wbClose').disabled=!!(gesturing||pending);
    const asking=!!confirm;
    const toolBusy=!!(gesturing||asking||pending||!dispose);
    $('wbHistory').disabled=toolBusy||!hist||wrongProfile(v)||temporary;
    $('wbHistory').classList.toggle('wbRecover',!!hist?.canResume()&&!wrongProfile(v));
    $('wbAssist').disabled=toolBusy||!assist||!gear||!dispose?.snapshot?.()||routeChanged||wrongProfile(v);
    $('wbBlind').disabled=toolBusy||!blind||!canEdit;
    $('wbBand').disabled=toolBusy||!canEdit;
    $('wbSource').disabled=!!(gesturing||asking||pending||!origin);
    $('wbCanvas').inert=!!pending||asking;
    $('wbLive').disabled=!!(pending||asking||!origin||!canListen||unsafePreview||!dispose&&!edit);
    press('wbLive',live);
    const restoreSelected=unsafePreview&&returned();
    $('wbOriginal').querySelector('b').hidden=!!restoreSelected;
    say('wbOriginalText',restoreSelected?t('Restore','Geri al'):t('Original','Orijinal'));
    $('wbOriginal').disabled=!!(asking||!(restoreSelected?canRestore:canListen));
    $('wbEdited').disabled=!!(asking||!canEdit);
    press('wbEdited',!!(heard&&heard===signature(edit)));
    press('wbOriginal',heard==='original');
    $('wbApply').disabled=!!(asking||demo||!ok||!edit||unsafePreview||temporary&&!canRestore);
    $('wbReturn').hidden=!returned();
    $('wbReturn').disabled=!!(asking||!ok||unsafePreview||temporary&&!canRestore);
    $('wbAlert').hidden=!asking;
    dialog.querySelector('.wbListen').hidden=asking;
    dialog.querySelector('.wbCommit').hidden=asking;
    $('wbStatus').hidden=asking;
    $('wbEnable').hidden=asking||demo||!match||temporary||wrongProfile(v)||s.peqEnable!==0;
    $('wbEnable').disabled=!ok||!ui.canEnablePeq();
    if(asking)askLeave(temporary,canRestore);
    // Keep the message height stable until a drag ends.
    if(gesturing)return;
    const {message,warning}=statusMessage(v,{ok,demo,temporary,unsafePreview,moved:routeChanged||foreign});
    $('wbStatus').classList.toggle('wbWarn',warning);
    say('wbStatus',message);
  }
  function update(v,kind){
    if(!dialog.open)return;
    if(!v.connected||!v.state||v!==owner){end();return;}
    if(kind==='pause'||kind==='error'||document.hidden){
      live=false;pending=null;heard='';interrupted=true;
      interruptTools();
      dispose?.cancelGesture?.();
      notice=t('Paused. Check the X8 before listening.','Duraklatıldı. Dinlemeden önce X8’i kontrol et.');
    }
    // The tutorial blocks actions, but a pending read may still populate
    // the editor underneath it. Apply owns its own snapshot until it closes.
    if($('eqSetup')?.open)return;
    if(pending&&kind==='liveEq'){finish(v);return;}
    if(kind==='peq'||v.demo||v.eqError)loading=false;
    if(!origin&&!loading&&(v.demo||v.live&&v.eqAt&&!v.eqLoading&&!v.eqError))initialize(v);
    const rate=model.rate(v.state)||null;
    const changedDevice=route(v.state)!==binding||origin&&active(v)&&!unchanged(v);
    const changedRate=dispose&&rate!==previousRate;
    // Interrupt only on the transition. Later polls of the same route
    // must leave local-only edits alone while device actions stay locked.
    if(!pending&&(changedDevice&&!stale||changedRate)){
      live=false;heard='';notice='';
      interruptTools();
      dispose?.cancelGesture?.();
    }
    if(!pending&&(changedDevice||active(v)))stale=!!changedDevice;
    if(changedRate){
      previousRate=rate;live=false;dispose.setRate(rate);
    }
    guard();
  }
  function open(value=null){
    const v=view();
    if(dialog.open||!v.connected||!v.state||document.hidden)return;
    owner=v;focus=document.activeElement;binding=route(v.state);
    initial=value?copy(value):null;
    live=interrupted=dirty=stale=false;notice=heard='';loading=!v.demo;draftDevice=null;
    gear=null;
    assist??=window.X8EQAssist();
    blind??=window.X8BlindTest({icon,
      send:op=>send(view(),op,null,'blind'),
      done:stopped=>{
        // A failed trial, including a volume change between sides, invalidates
        // the last audition. Closing the dialog must never send a command.
        if(stopped){live=false;heard='';interrupted=true;}
        guard();
      },
      allowed:()=>ready(view())&&play(view(),selected)&&play(view(),origin)&&play(view(),edit)});
    shell();dialog.showModal();
    timer=setInterval(guard,600);
    // Always resolve the X8's actual selection, even when the browser has
    // a different row highlighted. Polls are read-only.
    ui.eq(true);update(v,'open');
  }
  dialog.oncancel=e=>{e.preventDefault();back();};
  return {open,back,update};
};
