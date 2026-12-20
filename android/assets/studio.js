// Presentation only. No network, device client, clipboard reads or free-form
// command evaluation. Fresh EQ comparisons go through the existing monitor.
'use strict';
window.X8Studio=function({chart,filterTable,stats,compare,invalidate,collection,setup,audition,editCurve}){
  const $=id=>document.getElementById(id);
  const D=window.X8Designer;
  let device='t5',level=2,chat=false,draft=null,source='',connected=false;
  let previewing=false,canApply=false,customized=false;
  const say=(id,text)=>$(id).textContent=text;
  const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const edit=$('editWish'), presets=Array.from($('listeningPresets').querySelectorAll('button'));
  const cues={speech:'Clear narration',stadium:'Fuller chants and claps',music:'Vocals with natural warmth'};
  const tips={
    lyd5:{
      speech:'For YouTube speech. If voices sound thin, try Gentle.',
      stadium:'For a fuller crowd. Try Gentle if whistles sound sharp.',
      music:'For natural vocals. Try Standard if bass still covers the singer.'
    },
    t5:{
      speech:'For podcasts and softer S sounds. Try Gentle if voices feel too close.',
      stadium:'For crowd detail. Try Standard if chants feel distant.',
      music:'For warm vocals. Try Standard if bass still masks the words.'
    }
  };
  const startHere=document.createElement('small');
  startHere.id='startHere';
  let quick=null, editor=null;
  const advice=window.X8Recommend.card($('draftCard'),collection,
    scale=>$('adjust').querySelector('[data-scale="'+scale+'"]').click());
  function sync(v){
    $('setupEQ').disabled=!canApply||!v.live;
    if(!draft||$('studio').hidden){advice.clear();return;}
    const base=quick?Number(D.listening[quick.dataset.preset][device].split(' ')[2]):undefined;
    advice.sync(draft,base,v);
  }
  function guidance(){
    startHere.remove();
    if(!quick)return;
    const key=quick.dataset.preset;
    const recommended=D.parse(D.listening[key][device]).intensity;
    startHere.textContent='Start here';
    $('adjust').querySelector('[data-scale="'+recommended+'"]').append(startHere);
    say('guideOutput',device==='lyd5'?'LYD 5 · XLR':'T5');
    say('guideTip',tips[device][key]);
    say('guideTrim',draft.preset.preamp+' dB');
  }
  function details(open){
    $('studio').classList.toggle('presetDetails',open);
    $('presetMore').setAttribute('aria-expanded',String(open));
    $('presetGuide').hidden=!open;
    if(!open)$('exportDetails').open=false;
    say('presetMore',open?'Fewer details':'Details');
  }
  $('presetMore').onclick=()=>{
    const expand=$('presetMore').getAttribute('aria-expanded')!=='true';
    details(expand);
    if(expand)$('presetGuide').scrollIntoView({block:'center'});
    else scrollTo(0,0);
  };
  function listening(button){
    // Leave custom request and reply fields alone, including an unsubmitted reply.
    if(!quick)editor={level,draft,source,name:$('versionName').value,note:$('versionNote').value,device};
    quick=button;
    for(const b of presets)press(b,b===quick);
    $('studio').classList.add('quickPreset');
    $('presetMore').hidden=false;
    say('editWish','Custom EQ');
    details(false);
    $('versionName').value=button.textContent.trim();
    $('versionNote').value='';
    generate(()=>D.parse(D.listening[button.dataset.preset][device]),'Preset');
    if(!draft)leavePreset();
  }
  for(const button of presets)button.onclick=()=>listening(button);
  function leavePreset(){
    if(!quick)return;
    quick=null;
    startHere.remove();
    for(const b of presets)press(b,false);
    $('studio').classList.remove('quickPreset');
    $('presetMore').hidden=true;
    details(false);
    say('editWish','Edit request');
    reset(false);
    ({level,draft,source,device}=editor);
    $('versionName').value=editor.name;
    $('versionNote').value=editor.note;
    editor=null;
    controls();
    draw();
  }
  const hint='Ask ChatGPT or another assistant for a one-line X8EQ1 reply.';
  say('copyHint',hint);
  $('aiReply').setAttribute('aria-describedby','copyHint aiError');
  $('wish').setAttribute('aria-describedby','aiError');
  $('aiResult').setAttribute('aria-labelledby','draftTitle');
  $('aiResult').setAttribute('role','region');
  $('draftTitle').tabIndex=-1;
  function editRequest(){
    if(!previewing||!draft||$('studio').hidden)return false;
    if(quick){
      const trigger=quick;leavePreset();trigger.focus({preventScroll:true});scrollTo(0,0);return true;
    }
    previewing=false;
    const modeButton=$(chat?'chatMode':'localMode');
    modeButton.focus({preventScroll:true});
    $('studio').scrollIntoView({block:'start'});
    return true;
  }
  edit.onclick=editRequest;
  function inspectDraft(){
    $(connected?'x8Actions':'draftTitle').focus({preventScroll:true});
    if(quick)scrollTo(0,0);
    else $('aiResult').scrollIntoView({block:'start'});
  }
  function revealReply(){
    // Keep the paste target above the fixed nav without opening the keyboard.
    $('aiReply').scrollIntoView({block:'center'});
  }
  const issue={
    conflict:'These changes pull in opposite directions. Choose one direction per band.',
    unknown:'Try a short sound request, such as “softer treble” or “daha net vokal”.',
    ambiguous:'I couldn’t tell which direction you wanted. Try a shorter request.',
    invalid:'Paste just one X8EQ1 line with one to four supported goals.',
    model:'The draft did not pass response validation. Try fewer changes.',
    other:'This reply is for a different device. Select the matching model first.'
  };
  function saved(){
    return collection.latest(device);
  }
  function copy(text){
    try{return !!window.X8?.copyDesign(text);}catch(e){return false;}
  }
  function request(){
    try{return D.prompt(device,$('wish').value,level);}catch(e){return '';}
  }
  const exampleWish=()=>window.X8Locale.get()==='tr'?'Daha net vokaller ve daha az bas':$('wish').defaultValue;
  function controls(){
    press($('chatMode'),chat);press($('localMode'),!chat);
    press($('aiT5'),device==='t5');press($('aiLyd'),device==='lyd5');
    for(const el of document.querySelectorAll('[data-scale]'))press(el,Number(el.dataset.scale)===level);
    $('handoff').hidden=!chat;$('offlineModel').hidden=chat;
    $('restoreDraft').hidden=!saved();
    $('x8Actions').hidden=$('compareAI').hidden=!connected;
    $('setupEQ').hidden=!canApply;
    $('previewBadge').hidden=!connected||(canApply&&!draft);
    $('previewReply').disabled=!$('aiReply').value.trim();
    $('copyWish').disabled=$('predict').disabled=!$('wish').value.trim();
    say('requestBody',chat?request():'');
    sync(window.Monitor.view());
  }
  function reset(clearReply=true){
    draft=null;previewing=false;invalidate();
    $('afterSave').hidden=true;
    if(clearReply){$('versionName').value='';$('versionNote').value='';}
    if(clearReply)$('aiReply').value='';
    $('aiResult').hidden=true;$('aiGraph').textContent='';
    $('exportDetails').open=false;$('promptDetails').open=false;
    say('aiError','');say('aiNotice','');
    say('copyHint',hint);
    controls();
  }
  function draw(){
    if(!draft)return;
    const model=window.X8EQ.response({...draft.preset,preamp:0},48000);
    const graph=chart(model,null);
    $('aiResult').hidden=false;
    say('draftTitle',draft.preset.name);say('aiSource',source);
    say('aiGoals',quick?cues[quick.dataset.preset]:draft.intents.map(k=>D.labels[k]).join(' · '));
    $('aiGraph').innerHTML=graph.html;graph.bind();
    if(quick)$('aiGraph').querySelector('svg').setAttribute('aria-label','Modeled response. Drag to inspect.');
    $('aiStats').innerHTML=stats([['Preamp',draft.preset.preamp+' dB'],['Margin',draft.headroomDb.toFixed(1)+' dB'],['Bands',draft.preset.filters.length]]);
    $('aiFilters').innerHTML=filterTable(draft.preset);
    say('aiBatch',draft.batch);
    say('aiExplain','48 kHz model · Margin includes preamp. '+(device==='lyd5'?'No room measurements.':'Actual level unknown.'));
    guidance();
    say('aiNotice',!connected?'Connect your X8 to apply this EQ.':canApply?'':'Demo preview');
    say('exportNotice','');
    $('exportDetails').open=false;
    controls();
  }
  function generate(fn,origin){
    reset(false);
    try{
      const result=fn();
      if(result.device!==device)throw Error('other');
      if(quick)result.preset.name=(device==='lyd5'?'LYD 5':'T5')+' · '+quick.textContent.trim();
      draft=result;source=origin;level=result.intensity;
      draw();
      previewing=true;
      if(origin!=='Adjusted')inspectDraft();
    }catch(e){
      draft=null;$('aiResult').hidden=true;
      say('aiError',issue[e.message]||issue.invalid);
      $('aiError').scrollIntoView({block:'nearest'});
    }
  }
  function select(which){
    if(device===which)return;
    if(quick){device=which;listening(quick);return;}
    let matching=false;
    if(chat&&$('aiReply').value.trim()){
      try{matching=D.parse($('aiReply').value).device===which;}catch(e){}
    }
    device=which;$('versionName').value=$('versionNote').value='';reset(!matching);
    if(matching){
      say('copyHint','The reply matches this model. Preview it when ready.');
      revealReply();
    }
  }
  function mode(on){
    leavePreset();
    if(chat===on)return;
    chat=on;reset();
  }
  $('aiT5').onclick=()=>{customized=true;select('t5');};
  $('aiLyd').onclick=()=>{customized=true;select('lyd5');};
  $('chatMode').onclick=()=>mode(true);
  $('localMode').onclick=()=>mode(false);
  $('wish').oninput=()=>{customized=true;reset();};
  $('aiReply').oninput=()=>{$('versionName').value=$('versionNote').value='';reset(false);};
  for(const b of document.querySelectorAll('#examples button'))b.onclick=()=>{
    customized=true;
    $('wish').value=b.dataset.prompt||b.textContent;reset();
  };
  for(const b of document.querySelectorAll('[data-scale]'))b.onclick=()=>{
    level=Number(b.dataset.scale);
    if(!draft){reset();return;}
    const goals=draft.intents;
    generate(()=>D.create(device,goals,level),'Adjusted');
    if(chat&&draft&&!quick)$('aiReply').value=draft.recipe;
  };
  $('copyWish').onclick=()=>{
    const text=request();
    if(!text)return;
    const ok=copy(text);
    $('promptDetails').open=!ok;
    say('copyHint',ok?'Copied. Paste into your assistant and return with its X8EQ1 line.':'Select and copy the request below.');
    if(ok)revealReply();
    else $('promptDetails').scrollIntoView({block:'start'});
  };
  $('tryReply').onclick=()=>{
    $('wish').value=exampleWish();
    reset();
    $('aiReply').value=D.create(device,['vocal_up','bass_down'],level).recipe;
    controls();say('copyHint','Example only. No assistant was contacted.');
    revealReply();
  };
  $('previewReply').onclick=()=>generate(()=>D.parse($('aiReply').value),'Imported');
  $('predict').onclick=()=>generate(()=>{
    const result=window.X8Intent.predict($('wish').value);
    if(result.error)throw Error(result.error);
    return D.create(device,result.intents,level);
  },'Local model');
  $('saveDraft').onclick=()=>{
    if(!draft)return;
    const ok=collection.add(draft.recipe,$('versionName').value,$('versionNote').value);
    say('aiNotice',ok?'New version saved on this phone.':'Could not save. Check your library or export a backup.');
    $('afterSave').hidden=!ok;
    if(ok&&!quick){$('versionName').value='';$('versionNote').value='';}
    controls();
  };
  function loadVersion(v){
    if(!v)return;
    leavePreset();
    device=D.parse(v.recipe).device;
    generate(()=>D.parse(v.recipe),'Saved');
    if(draft){
      $('wish').value=draft.intents.map(k=>D.labels[k]).join(', ');
      $('aiReply').value=draft.recipe;
      $('versionName').value=v.name;
      $('versionNote').value=v.note;
      controls();
    }
  }
  $('restoreDraft').onclick=()=>loadVersion(collection.get().data[device].versions[0]);
  function editCurrent(){
    if(connected&&!$('studio').hidden)
      editCurve(draft?{preset:draft.preset,device:draft.device}:null);
  }
  $('editDraft').onclick=e=>{if(e.isTrusted&&draft)editCurrent();};
  $('auditionAI').onclick=e=>{
    if(e.isTrusted&&connected&&draft&&!$('studio').hidden)audition(draft);
  };
  $('compareAI').onclick=()=>{if(connected&&draft)compare(draft.preset);};
  $('setupEQ').onclick=e=>{
    if(e.isTrusted&&canApply&&draft&&!$('studio').hidden)setup(draft);
  };
  $('copyBatch').onclick=()=>{
    if(!draft||!$('exportDetails').open)return;
    const ok=copy(draft.batch);
    say('exportNotice',ok?'Copied 10 bands and preamp. Use a new blank preset in Luxsin Batch Edit.':'Select the Batch Edit text below to copy.');
    if(!ok)$('exportDetails').scrollIntoView({block:'nearest'});
  };
  return {
    editCurrent,
    show(v){
      connected=!!v.state;
      canApply=!!(connected&&!v.demo&&v.connected&&setup);
      // Only seed an untouched editor. Explicit model choices and typed
      // requests survive subsequent visits, language and output changes.
      if(!draft&&!editor&&!$('aiReply').value&&!customized){
        $('wish').value=exampleWish();
        if(canApply&&v.live&&v.state.output===0)device='lyd5';
        if(canApply&&v.live&&v.state.output===2)device='t5';
      }
      $('studioBack').hidden=connected;
      say('previewBadge',v.demo?'Demo preview':'Draft');
      say('compareAI',v.demo?'Compare with demo':'Compare with X8');
      controls();draw();
      // The shared tab switcher resets scroll position after calling show().
      if(previewing)requestAnimationFrame(()=>{
        if(previewing&&draft&&!$('studio').hidden)inspectDraft();
      });
    },
    loadVersion,controls,sync,
    device:()=>device,
    back:editRequest,
    hide(){advice.clear();$('aiGraph').textContent='';$('aiFilters').textContent='';}
  };
};
