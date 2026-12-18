// Presentation only. No network, device client, clipboard reads or free-form
// command evaluation. Fresh EQ comparisons go through the existing monitor.
'use strict';
window.X8Studio=function({chart,filterTable,stats,compare,invalidate}){
  const $=id=>document.getElementById(id);
  const D=window.X8Designer;
  let device='t5',level=2,chat=true,draft=null,source='',connected=false;
  const say=(id,text)=>$(id).textContent=text;
  const press=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const issue={
    conflict:'These changes pull in opposite directions. Choose one direction per band.',
    unknown:'Try a short sound request, such as “softer treble” or “daha net vokal”.',
    ambiguous:'I couldn’t tell which direction you wanted. Try a shorter request.',
    invalid:'Paste just one X8EQ1 line with one to four supported goals.',
    model:'The draft did not pass response validation. Try fewer changes.',
    other:'This reply is for a different device. Select the matching model first.'
  };
  function saved(){
    try{return window.X8?.getRecipe(device)||'';}catch(e){return '';}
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
    draft=null;invalidate();
    if(clearReply)$('aiReply').value='';
    $('aiResult').hidden=true;$('aiGraph').textContent='';
    $('exportDetails').open=false;$('promptDetails').open=false;
    say('aiError','');say('aiNotice','');
    say('copyHint','Paste the request into ChatGPT or another assistant. It can reply with a single line, with or without MCP.');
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
    say('aiExplain','Filter curve at 48 kHz. Margin includes the manual preamp. '+(device==='lyd5'?'Listening preference only. No room measurement used.':'Model estimate only. Actual output level is unknown.'));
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
      $('aiResult').scrollIntoView({block:'start'});
    }catch(e){
      draft=null;$('aiResult').hidden=true;
      say('aiError',issue[e.message]||issue.invalid);
      $('aiError').scrollIntoView({block:'nearest'});
    }
  }
  function select(which){
    if(device===which)return;
    device=which;reset();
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
  $('aiReply').oninput=()=>reset(false);
  for(const b of document.querySelectorAll('#examples button'))b.onclick=()=>{
    $('wish').value=b.textContent;reset();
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
    say('copyHint',ok?'Copied. Paste into ChatGPT, then bring its X8EQ1 line back here.':'Select and copy the request below.');
  };
  $('tryReply').onclick=()=>{
    $('wish').value='Clearer vocals and less bass masking';
    reset();
    $('aiReply').value=D.create(device,['vocal_up','bass_down'],level).recipe;
    controls();say('copyHint','Example only. No assistant was contacted.');
  };
  $('previewReply').onclick=()=>generate(()=>D.parse($('aiReply').value),'Imported');
  $('predict').onclick=()=>generate(()=>{
    const result=window.X8Intent.predict($('wish').value);
    if(result.error)throw Error(result.error);
    return D.create(device,result.intents,level);
  },'On device');
  $('saveDraft').onclick=()=>{
    if(!draft)return;
    let ok=false;
    try{ok=window.X8?.saveRecipe(device,draft.recipe);}catch(e){}
    say('aiNotice',ok?'Saved on this phone. Load saved restores the latest draft for this model.':'Could not save on this phone. You can still copy the EQ.');
    controls();
  };
  $('restoreDraft').onclick=()=>{
    generate(()=>D.parse(saved()),'Saved');
    if(draft){
      $('wish').value=draft.intents.map(k=>D.labels[k]).join(', ');
      $('aiReply').value=draft.recipe;controls();
    }
  };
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
    },
    hide(){$('aiGraph').textContent='';$('aiFilters').textContent='';}
  };
};
