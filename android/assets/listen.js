// A listening notebook only. A deliberately explicit tap records each audition.
// No audio, device calls, selected-slot inference or changes to the preset bank.
'use strict';
window.X8Listen=Object.freeze({
  render({host,lang,choices,session,results,save}){
    const tr=lang==='tr', t=(en,turkish)=>tr?turkish:en;
    const locale=tr?'tr-TR':'en-GB';
    const clean=s=>typeof s==='string'?s.trim():'';
    const key=s=>clean(s).normalize('NFC').toLocaleLowerCase(locale).replace(/\s+/g,' ');
    const available=[];
    for(const option of choices){
      const full=clean(option.name);
      // Library versions have an identifying prefix added to a 64-character name.
      const name=full.length>64?full.slice(0,63).replace(/[\ud800-\udbff]$/,'')+'…':full;
      if(name&&!available.some(v=>key(v.name)===key(name)))available.push({id:String(option.id),name});
    }
    const limit=32;
    let active=session,history=results.slice(0,limit),vote='',note='',confirmSkip=false;
    const root=document.createElement('div');
    root.className='listen';
    root.lang=lang;
    host.replaceChildren(root);
    // All user-visible strings, including restored names and notes, stay text.
    function el(tag,parent,cl='',text=''){
      const n=document.createElement(tag);
      n.className=cl;n.textContent=text;parent.appendChild(n);return n;
    }
    function button(parent,id,text,fn,cl=''){
      const b=el('button',parent,cl,text);
      b.type='button';b.id=id;b.onclick=fn;return b;
    }
    function error(text){
      const line=root.querySelector('.listenError');
      line.textContent=text;
      if(text)line.scrollIntoView({block:'nearest'});
    }
    function commit(next,entries=history,message=''){
      if(root.parentNode!==host)return;
      const recent=entries.slice(0,limit);
      let ok=false;
      try{ok=save(next,recent);}catch(e){}
      if(!ok){
        error(t('Could not save. Your changes are still here. Try again.','Kaydedilemedi. Değişiklikleriniz bu ekranda duruyor. Tekrar deneyin.'));
        return;
      }
      active=next;history=recent;confirmSkip=false;
      if(!active){note='';vote='';}
      paint(message);
    }
    function pick(parent,side,initial){
      const label=el('label',parent,'listenPick');
      el('span',label,'listenLetter listen'+side,side);
      const sel=el('select',label);
      sel.id='listen'+side;
      sel.setAttribute('aria-label',t('Preset ','Ön ayar ')+side);
      for(const {id,name} of available){
        const option=el('option',sel,'',name);option.value=id;
      }
      const own=el('option',sel,'',t('Enter a label…','Etiket girin…'));own.value='manual';
      const field=el('input',parent,'listenText');
      field.id='listenLabel'+side;field.maxLength=64;field.autocomplete='off';
      field.placeholder=t('X8 slot name for ','X8 ön ayar adı · ')+side;
      field.setAttribute('aria-label',field.placeholder);
      sel.value=available[initial]?.id||'manual';
      field.hidden=sel.value!=='manual';
      sel.onchange=()=>{field.hidden=sel.value!=='manual';error('');if(!field.hidden)field.focus();};
      field.oninput=()=>error('');
      return ()=>field.hidden?available.find(v=>v.id===sel.value)?.name:clean(field.value);
    }
    function setup(body){
      el('h3',body,'',t('Choose two presets','İki ön ayar seçin'));
      el('p',body,'',t('Use two presets already on your X8. Pick their names here or enter your own labels.','X8’de kayıtlı iki ön ayar kullanın. Listeden adlarını seçin veya kendi etiketlerinizi yazın.'));
      const left=pick(body,'A',0),right=pick(body,'B',1);
      button(body,'listenStart',t('Start comparison','Karşılaştırmayı başlat'),()=>{
        const a=left(),b=right();
        if(!a||!b||a.length>64||b.length>64||key(a)===key(b)){
          error(t('Enter two different names, up to 64 characters each.','Her biri en fazla 64 karakter olan iki farklı ad girin.'));
          return;
        }
        commit({a,b,heardA:false,heardB:false});
      },'listenMain');
    }
    function heard(parent,side){
      const field='heard'+side,done=active[field];
      const card=el('div',parent,'listenAudition');
      el('span',card,'listenLetter listen'+side,side);
      const name=el('strong',card,'',active[side.toLowerCase()]);name.dir='auto';
      const b=button(card,'listenHeard'+side,done?t('✓ Heard','✓ Dinledim'):t('Heard '+side,'Dinledim'),()=>{
        const previous=vote;
        if(done)vote='';
        commit({...active,[field]:!done});
        if(active[field]===done)vote=previous;
      },'listenMark');
      b.setAttribute('aria-pressed',String(done));
      b.setAttribute('aria-label',t('I listened to ','Dinledim · ')+side+' · '+name.textContent);
    }
    function audition(body){
      const count=Number(active.heardA)+Number(active.heardB);
      const head=el('div',body,'listenRow');
      el('h3',head,'',t('Listen to each preset','İkisini de dinleyin'));
      el('span',head,'listenCount',count+' / 2');
      el('p',body,'',t('Select each preset on the X8 yourself. Replay the same passage at a similar level and mark each one after listening.','Ön ayarları X8 üzerinden sırayla seçin. Aynı bölümü benzer ses seviyesinde dinleyin ve her birini işaretleyin.'));
      heard(body,'A');heard(body,'B');
      if(count===2){
        el('h3',body,'listenQuestion',t('Which sounded better?','Hangisi daha iyi geldi?'));
        const buttons=el('div',body,'listenVote');
        buttons.setAttribute('role','group');
        buttons.setAttribute('aria-label',t('Preference','Tercih'));
        for(const [value,label] of [['a','A'],['b','B'],['tie',t('Tie','Eşit')]]){
          const b=button(buttons,'listen'+(value==='tie'?'Tie':'Vote'+label),label,()=>{
            vote=value;
            for(const item of buttons.children)item.setAttribute('aria-pressed',String(item===b));
            submit.disabled=false;error('');
          });
          b.setAttribute('aria-pressed',String(vote===value));
        }
        const label=el('label',body,'listenNoteLabel',t('Listening note · optional','Dinleme notu · isteğe bağlı'));
        label.htmlFor='listenNote';
        const field=el('textarea',body,'listenText');field.id='listenNote';
        field.maxLength=400;field.rows=2;field.value=note;
        field.placeholder=t('What stood out in the same passage?','Aynı bölümde ne dikkatinizi çekti?');
        field.oninput=()=>{note=field.value;};
        const submit=button(body,'listenSave',t('Save result','Sonucu kaydet'),()=>{
          if(!active.heardA||!active.heardB||!['a','b','tie'].includes(vote))return;
          if(note.trim().length>400){error(t('Use up to 400 characters.','En fazla 400 karakter kullanın.'));return;}
          const entry={a:active.a,b:active.b,choice:vote,note:note.trim(),at:Date.now()};
          commit(null,[entry,...history],t('Result saved','Sonuç kaydedildi'));
        },'listenMain');
        submit.disabled=!vote;
      }
      if(confirmSkip){
        el('p',body,'listenQuestion',t('End this comparison without saving a result?','Bu karşılaştırma sonuç kaydetmeden kapatılsın mı?'));
        const actions=el('div',body,'listenVote');
        button(actions,'listenCancel',t('Continue','Devam et'),()=>{confirmSkip=false;paint();});
        button(actions,'listenConfirmSkip',t('Skip','Atla'),()=>commit(null,history,t('Comparison skipped','Karşılaştırma atlandı')));
      }else button(body,'listenSkip',t('Skip comparison','Karşılaştırmayı atla'),()=>{confirmSkip=true;paint();},'listenSecondary');
    }
    function log(){
      const group=el('details',root,'listenHistory');group.id='listenHistory';
      el('summary',group,'',t('Listening history','Dinleme geçmişi')+' · '+history.length+' / '+limit);
      group.open=!active&&history.length>0;
      if(!history.length)el('p',group,'',t('The first saved comparison will appear here.','İlk kaydettiğiniz karşılaştırma burada görünecek.'));
      for(const result of history){
        const entry=el('div',group,'listenEntry');
        const head=el('div',entry,'listenRow');
        el('strong',head,'listenWinner',result.choice==='tie'?t('Tie','Eşit'):
          result.choice.toUpperCase()+t(' preferred',' tercih edildi'));
        const date=new Date(result.at);
        el('time',head,'',date.toLocaleString(locale,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}));
        for(const side of ['a','b']){
          const line=el('div',entry,'listenRow');
          el('b',line,'listen'+side.toUpperCase(),side.toUpperCase());
          el('span',line,'',result[side]).dir='auto';
        }
        if(result.note)el('p',entry,'listenMemo',result.note).dir='auto';
      }
    }
    function paint(message=''){
      root.replaceChildren();
      const status=el('div',root,'listenSuccess',message);
      status.setAttribute('role','status');
      const body=el('div',root,'listenBody');
      if(active)audition(body);else setup(body);
      el('div',body,'listenError').setAttribute('role','alert');
      el('p',root,'listenFine',t('Manual test only. No playback or X8 controls. The latest 32 results per model stay on this phone.',
        'Uygulama ses çalmaz ve X8’i kontrol etmez. Her modelin son 32 sonucu telefonda tutulur.'));
      log();
    }
    paint();
  }
});
