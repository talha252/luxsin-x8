// Presentation only. No network, device client, clipboard reads or free-form
// command evaluation. Fresh EQ comparisons go through the existing monitor.
'use strict';
window.X8Studio=function({chart,filterTable,stats,compare,invalidate,collection}){
  const $=id=>document.getElementById(id);
  const D=window.X8Designer;
  let device='t5',level=2,chat=true,draft=null,source='',connected=false;
  let previewing=false;
  const say=(id,text)=>$(id).textContent=text;
  const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const edit=document.createElement('button');
  edit.id='editWish';
  edit.textContent='Edit request';
  edit.setAttribute('aria-controls','wish');
  $('draftCard').before(edit);
  const hint='Ask ChatGPT or another assistant for a one-line X8EQ1 reply.';
  say('copyHint',hint);
  $('aiReply').setAttribute('aria-describedby','copyHint aiError');
  $('wish').setAttribute('aria-describedby','aiError');
  $('aiResult').setAttribute('aria-labelledby','draftTitle');
  $('aiResult').setAttribute('role','region');
  $('draftTitle').tabIndex=-1;
  function editRequest(){
    if(!previewing||!draft||$('studio').hidden)return false;
    previewing=false;
    const modeButton=$(chat?'chatMode':'localMode');
    modeButton.focus({preventScroll:true});
    $('studio').scrollIntoView({block:'start'});
    return true;
  }
  edit.onclick=editRequest;
  function inspectDraft(){
    $('draftTitle').focus({preventScroll:true});
    $('aiResult').scrollIntoView({block:'start'});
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
  function controls(){
    press($('chatMode'),chat);press($('localMode'),!chat);
    press($('aiT5'),device==='t5');press($('aiLyd'),device==='lyd5');
    for(const el of document.querySelectorAll('[data-scale]'))press(el,Number(el.dataset.scale)===level);
    $('handoff').hidden=!chat;$('offlineModel').hidden=chat;
    $('restoreDraft').hidden=!saved();
    $('compareAI').hidden=!connected;
    $('previewReply').disabled=!$('aiReply').value.trim();
    $('copyWish').disabled=$('predict').disabled=!$('wish').value.trim();
    say('requestBody',request());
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
    say('aiGoals',draft.intents.map(k=>D.labels[k]).join(' · '));
    $('aiGraph').innerHTML=graph.html;graph.bind();
    $('aiStats').innerHTML=stats([['Preamp',draft.preset.preamp+' dB'],['Margin',draft.headroomDb.toFixed(1)+' dB'],['Bands',draft.preset.filters.length]]);
    $('aiFilters').innerHTML=filterTable(draft.preset);
    say('aiBatch',draft.batch);
    say('aiExplain','48 kHz model · Margin includes preamp. '+(device==='lyd5'?'No room measurements.':'Actual level unknown.'));
    say('aiNotice','Preview only. No changes sent to your X8.');
    $('exportDetails').open=false;
    controls();
  }
  function generate(fn,origin){
    reset(false);
    try{
      const result=fn();
      if(result.device!==device)throw Error('other');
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
    if(chat===on)return;
    chat=on;reset();
  }
  $('aiT5').onclick=()=>select('t5');
  $('aiLyd').onclick=()=>select('lyd5');
  $('chatMode').onclick=()=>mode(true);
  $('localMode').onclick=()=>mode(false);
  $('wish').oninput=()=>reset();
  $('aiReply').oninput=()=>{$('versionName').value=$('versionNote').value='';reset(false);};
  for(const b of document.querySelectorAll('#examples button'))b.onclick=()=>{
    $('wish').value=b.dataset.prompt||b.textContent;reset();
  };
  for(const b of document.querySelectorAll('[data-scale]'))b.onclick=()=>{
    level=Number(b.dataset.scale);
    if(!draft){reset();return;}
    const goals=draft.intents;
    generate(()=>D.create(device,goals,level),'Adjusted');
    if(chat&&draft)$('aiReply').value=draft.recipe;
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
    $('wish').value='Clearer vocals and less bass masking';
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
  },'On device');
  $('saveDraft').onclick=()=>{
    if(!draft)return;
    const ok=collection.add(draft.recipe,$('versionName').value,$('versionNote').value);
    say('aiNotice',ok?'Saved as a new version.':'Could not save. Check your library or export a backup.');
    $('afterSave').hidden=!ok;
    if(ok){$('versionName').value='';$('versionNote').value='';}
    controls();
  };
  function loadVersion(v){
    if(!v)return;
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
  $('compareAI').onclick=()=>{if(connected&&draft)compare(draft.preset);};
  $('copyBatch').onclick=()=>{
    if(!draft)return;
    const ok=copy(draft.batch);
    say('aiNotice',ok?'Copied 10 bands and preamp. Use a new blank preset in Luxsin Batch Edit.':'Select the Batch Edit text below to copy.');
    $('exportDetails').open=!ok;
    if(!ok)$('exportDetails').scrollIntoView({block:'nearest'});
  };
  return {
    show(v){
      connected=!!v.state;
      $('studioBack').hidden=connected;$('previewBadge').hidden=!connected;
      say('compareAI',v.demo?'Compare with demo':'Compare with X8');
      controls();draw();
      // The shared tab switcher resets scroll position after calling show().
      if(previewing)requestAnimationFrame(()=>{
        if(previewing&&draft&&!$('studio').hidden)inspectDraft();
      });
    },
    loadVersion,controls,
    device:()=>device,
    back:editRequest,
    hide(){$('aiGraph').textContent='';$('aiFilters').textContent='';}
  };
};
