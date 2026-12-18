// An X8EQ1 preview stays local. Recommendations read the library and the
// monitor's sanitized snapshot. They have no transport, file or clipboard API.
'use strict';
window.X8Recommend=(()=>{
  const key=goals=>[...goals].sort().join(' ');
  function suggest(draft,group,base=1){
    const goals=key(draft.intents), options=new Map();
    for(const entry of group.versions){
      const [tag,model,level,...ids]=entry.recipe.split(' ');
      const label='v'+entry.id+' · '+entry.name;
      // A/B history stores labels only. Never guess from a note, a shortened
      // label, an old name or a version number without the matching title.
      if(tag==='X8EQ1'&&model===draft.device&&label.length<=64&&key(ids)===goals)
        options.set(label,Number(level));
    }
    const prefix=draft.device==='lyd5'?'LYD5 ':'T5 ';
    if(goals==='bass_down vocal_up'){
      // Vocal is the Standard recipe. Balanced has gentler bass and vocal
      // adjustments on these two models, but is not the same filter set.
      for(const name of ['Vocal','Vokal'])options.set(prefix+name,2);
      for(const name of ['Balanced','Dengeli'])options.set(prefix+name,1);
    }else if(goals==='bass_down'){
      for(const name of ['Bass trim','Bas azaltma'])options.set(prefix+name,2);
    }
    const score=[0,0,0,0],wins=[0,0,0,0];
    let count=0,approx=false;
    for(const r of group.results){
      const a=options.get(r.a),b=options.get(r.b);
      if(!a||!b||a===b||!['a','b'].includes(r.choice))continue;
      const winner=r.choice==='a'?a:b,loser=winner===a?b:a;
      wins[winner]++;score[winner]++;score[loser]--;count++;
      if([r.a,r.b].some(name=>name===prefix+'Balanced'||name===prefix+'Dengeli'))approx=true;
    }
    const best=Math.max(...score);
    const winner=best>0&&score.indexOf(best)===score.lastIndexOf(best)?score.indexOf(best):0;
    return {level:winner||base,wins:wins[winner],count,approx};
  }
  function reference(draft,v,now){
    const a=v.state,b=v.peq;
    if(!v.connected||!a)return 'offline';
    if(v.demo)return 'demo';
    const fresh=(at,max)=>Number.isFinite(at)&&at>0&&now>=at&&now-at<max;
    if(!v.live||!fresh(v.checked,4500)||!fresh(v.observed,30000)||a.device!=='Luxsin-X8'||
        v?.previewActive||v?.liveEqAction==='sending'||v.controlAction==='sending'||v.volumeAction==='sending'||['sending','verifying'].includes(v.peqAction))return 'waiting';
    if(a.output!==(draft.device==='lyd5'?0:2))return 'route';
    if(v.eqError)return 'missing';
    if(!b||!fresh(v.eqAt,30000)||v.eqLoading)return 'waiting';
    if(!Number.isSafeInteger(a.msgCount)||a.msgCount!==b.msgCount||!Number.isInteger(a.peqSelect)||
        a.peqSelect!==b.peqSelect||![0,1].includes(a.peqEnable)||a.peqEnable!==b.peqEnable)return 'missing';
    const selected=b.peq?.[a.peqSelect];
    if(!selected||selected.invalid||!Array.isArray(selected.filters))return 'missing';
    return selected;
  }
  function difference(draft,reference){
    const shape=p=>window.X8EQ.response({...p,preamp:0},48000);
    const model=shape(draft.preset),ref=shape(reference);
    if(!ref.points.length||!model.points.length)return null;
    return [120,draft.device==='t5'?2400:2200,8000].map(hz=>{
      const a=model.gainAt(hz),b=ref.gainAt(hz);
      return {hz,delta:Number.isFinite(a)&&Number.isFinite(b)&&Math.min(a,b)>-160?a-b:null};
    });
  }
  function card(parent,collection,adjust){
    function add(node,tag,id){
      const item=document.createElement(tag);
      if(id)item.id=id;
      node.appendChild(item);return item;
    }
    const box=document.createElement('section');
    box.id='aiAdvice';box.setAttribute('translate','no');box.setAttribute('aria-labelledby','aiSuggestion');
    parent.after(box);
    const head=add(box,'div'),title=add(head,'h3','aiSuggestion'),tryIt=add(head,'button','aiTry');
    const reason=add(box,'p','aiHistory'),trim=add(box,'p','aiTrim');
    const compared=add(box,'div','aiCompared'),caption=add(compared,'p','aiReference');
    const values=add(compared,'div','aiDeltas'),foot=add(compared,'p','aiScope');
    const listen=add(box,'button','aiListen');listen.dataset.library='listen';
    let last=[],timer;
    function clear(){
      clearTimeout(timer);last=[];box.hidden=true;tryIt.onclick=null;
      values.replaceChildren();caption.textContent='';
    }
    function sync(draft,base,v){
      if(!draft){clear();return;}
      const group=collection.get().data[draft.device],lang=window.X8Locale.get();
      const current=reference(draft,v,Date.now());
      const key=[draft,base,group,lang,current,v.state];
      // The regular counter poll does not need to rebuild any filter curves.
      if(key.every((x,i)=>last[i]===x))return;
      last=key;clearTimeout(timer);box.hidden=false;
      const tr=lang==='tr',t=(en,turkish)=>tr?turkish:en;
      const label=t(['','Gentle','Standard','Strong'],['','Hafif','Standart','Güçlü']);
      const {level,wins,count,approx}=suggest(draft,group,base);
      title.textContent=t('Suggested · ','Öneri · ')+label[level];
      tryIt.hidden=level===draft.intensity;
      tryIt.textContent=t('Preview','Önizle');
      tryIt.onclick=()=>adjust(level);
      listen.textContent=t('A/B listening ›','A/B dinleme ›');
      const history=count===1?t('You preferred this strength in one matching A/B test.',
        'Eşleşen tek A/B testinde bu yoğunluğu tercih ettin.'):
        t('You chose this strength in '+wins+' of '+count+' matching A/B tests.',
          'Eşleşen '+count+' A/B testinin '+wins+' tanesinde bu yoğunluğu seçtin.');
      const fallback=(count?t('Your A/B results are split. ','A/B sonuçların karışık. '):
        t('No matching A/B results. ','Eşleşen A/B sonucu yok. '))+
        (base?t('Start with the preset’s original strength.','Ön ayarın ilk yoğunluğuyla başla.'):
          t('Start small. Save two strengths to compare them.','Hafif ile başla. Karşılaştırmak için iki farklı yoğunluk kaydet.'));
      reason.textContent=(wins?history:fallback)+(approx?t(' Balanced counts as Gentle.',' Dengeli profili Hafif sayılır.'):'');
      const total=draft.preset.filters.reduce((sum,f)=>sum+Math.max(0,Math.round(f.gain*10)),0)/10;
      const db=n=>n.toFixed(1).replace('.',tr?',':'.')+' dB';
      const preamp=draft.preset.preamp+' dB';
      trim.textContent=total===0?t('No boosts. The preamp leaves 1 dB of margin.',
        'Artış yok. Ön kazanç 1 dB pay bırakır.'):
        t('The '+preamp+' preamp covers all boosts ('+db(total)+', rounded up) plus 1 dB of margin.',
          'Ön kazanç '+preamp+'. Toplam '+db(total)+' artış yukarı yuvarlanır ve 1 dB pay eklenir.');
      compared.hidden=current==='offline'||current==='demo';
      values.replaceChildren();values.hidden=foot.hidden=true;
      if(compared.hidden){caption.textContent='';return;}
      if(current==='waiting'){caption.textContent=t('Waiting for fresh X8 settings.','X8 ayarları güncelleniyor.');return;}
      if(current==='route'){caption.textContent=t('This draft is for a different output.','Bu taslak başka bir çıkış için.');return;}
      const deltas=current==='missing'?null:difference(draft,current);
      if(!deltas){caption.textContent=t('Selected preset unavailable. Check EQ presets.','Seçili profil okunamadı. EQ profillerini kontrol et.');return;}
      const a=v.state;
      caption.textContent=t('Change from X8 preset','X8 profiline göre fark')+' · ';
      add(caption,'bdi').textContent=current.name||'#'+(a.peqSelect+1);
      values.hidden=foot.hidden=false;
      for(const {hz,delta} of deltas){
        const col=add(values,'div');
        add(col,'small').textContent=hz<1000?hz+' Hz':String(hz/1000).replace('.',tr?',':'.')+' kHz';
        add(col,'b').textContent=delta===null?'—':Math.abs(delta)<.05?db(0):(delta>0?'+':'')+db(delta);
      }
      const rate=String(a.audioFormat||'').match(/(\d{2,6}(?:[.,]\d+)?)\s*(k?)hz/i);
      const direct=/\bDSD/i.test(a.audioFormat)||(rate&&Number(rate[1].replace(',','.'))*(rate[2]?1000:1)>192000);
      const off=!a.peqEnable?t('PEQ off · ','PEQ kapalı · '):
        a.dsp_enable===0||a.audio_enable===0?'Bypass · ':direct?t('Possible bypass · ','Bypass olabilir · '):'';
      foot.textContent=off+t('48 kHz filter model only, without preamps.','48 kHz filtre modeli, ön kazançlar hariç.');
      // Expire even when a slow request delays the next monitor callback.
      const expiry=Math.min(v.eqAt+30000,v.observed+30000,v.checked+4500);
      timer=setTimeout(()=>{last=[];sync(draft,base,v);},Math.max(1,expiry-Date.now()));
    }
    return {clear,sync};
  }
  return Object.freeze({suggest,reference,difference,card});
})();
