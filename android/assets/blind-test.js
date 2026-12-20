// A trial owns only temporary curves. The editor owns transport and readback.
(function(w){
  'use strict';
  const letters=['A','B'];
  const gear={lyd5:'LYD 5',t5:'T5'};
  const t=(en,tr)=>w.X8Locale.get()==='tr'?tr:en;
  const fmt=(n,digits=1)=>n.toFixed(digits).replace('.',t('.',',')).replace('-','−')+' dB';
  const role=i=>i===0?t('Original','Orijinal'):i===1?t('Edited','Düzenlenen'):t('No preference','Fark etmez');
  const key=device=>'blind-'+device;
  const limit=48;

  // Equal energy per octave (pink-noise model). Use common log-frequency
  // midpoints instead of response.points, which also includes filter peaks.
  function match(original,edited,rate){
    if(!Number.isInteger(rate)||rate<8000||rate>192000)return {error:'curve'};
    const curves=[original,edited].map(p=>w.X8CurveEditor.manualDraft(p));
    const levels=[],shapes=[];
    const span=Math.min(20000,.49*rate)/20;
    for(const curve of curves){
      if(!curve||curve.filters.some(f=>f.fc>=rate/2))return {error:'curve'};
      // Even a previously saved X8 preset may require additional attenuation
      // to become a safe, manually adjusted temporary curve.
      const reserve=w.X8CurveEditor.requiredTenths(curve);
      if(reserve>150)return {error:'budget'};
      curve.preamp=Math.min(Math.round(curve.preamp*10),-reserve)/10||0;
      const model=w.X8EQ.response({...curve,preamp:0},rate);
      if(!model.points.length)return {error:'curve'};
      const shape=Array.from({length:512},(_,i)=>model.gainAt(20*Math.pow(span,(i+.5)/512)));
      if(!shape.every(Number.isFinite))return {error:'curve'};
      const power=shape.reduce((sum,y)=>sum+Math.pow(10,y/10),0)/shape.length;
      levels.push(10*Math.log10(power)+curve.preamp);
      shapes.push(shape);
      // Use identical neutral names even in the temporary request. The X8
      // bridge binds both to the saved slot and never creates a preset.
      curve.name='A/B';
    }
    const louder=levels[0]>levels[1]?0:1;
    const difference=Math.abs(levels[0]-levels[1]);
    const trim=Math.min(Math.round(difference*10),150+Math.round(curves[louder].preamp*10));
    const gap=Math.abs(difference-trim/10);
    if(!Number.isFinite(gap)||gap>.0500001)return {error:'budget',gap};
    curves[louder].preamp=(Math.round(curves[louder].preamp*10)-trim)/10;
    const control=shapes[0].every((y,i)=>Math.abs(y-shapes[1][i])<1e-6);
    return {curves,gap,control};
  }
  function shuffle(){
    // Keep the mapping private to the trial until the vote and restore succeed.
    const first=w.crypto.getRandomValues(new Uint8Array(1))[0]&1;
    return [first,1-first];
  }

  // Only local filter parameters, votes and names. Exact parameters preserve
  // the identity of each version even when two drafts have the same name.
  function history(device){
    try{
      const raw=w.X8.getStudio(key(device))||'[]';
      const rows=JSON.parse(raw);
      return Array.isArray(rows)&&rows.length<=limit&&rows.every(row=>
        row&&Number.isSafeInteger(row.at)&&row.at>0&&row.at<8640000000000000&&
        [0,1,2].includes(row.choice)&&[0,1].includes(row.first)&&
        Number.isFinite(row.gap)&&row.gap>=0&&row.gap<.051&&
        Array.isArray(row.pair)&&row.pair.length===2&&
        row.pair.every(p=>typeof p?.name==='string'&&p.name.length<=80&&
          Number.isFinite(p.trim)&&w.X8CurveEditor.manualDraft(p)))?rows:null;
    }catch(_){return null;}
  }
  function store(device,rows){
    try{return w.X8.setStudio(key(device),JSON.stringify(rows.slice(0,limit)))===true;}
    catch(_){return false;}
  }
  function save(trial,choice){
    const rows=history(trial.device);
    if(!rows)return false;
    const pair=trial.drafts.map((p,i)=>{
      const item=w.X8CurveEditor.manualDraft(p);
      item.name=item.name.slice(0,80);
      item.trim=trial.curves[i].preamp;
      return item;
    });
    rows.unshift({at:Date.now(),choice,first:trial.order[0],gap:trial.gap,rate:trial.rate,pair});
    return store(trial.device,rows);
  }
  function context(v){
    if(!v?.connected||!v.state||v.eqError||!v.demo&&!v.live)return null;
    // Any input, level or processing change between auditions voids the
    // comparison, even when the endpoint still reports a valid PEQ bank.
    const fields=Object.keys(v.state).filter(k=>k!=='msgCount'&&k!=='bt_status').sort();
    return JSON.stringify([v.ip,v.recovered,fields.map(k=>[k,v.state[k]])]);
  }
  function blindTest({icon,send,allowed,done}){
    const dialog=document.createElement('dialog');
    dialog.id='blindTest';
    dialog.setAttribute('aria-labelledby','blindTitle');
    dialog.setAttribute('translate','no');
    document.body.append(dialog);
    const $=id=>dialog.querySelector('#'+id);
    const view=()=>w.Monitor.view();
    let trial,pending,focus;

    function list(){
      const box=$('blindHistory');
      box.hidden=trial.demo;
      if(trial.demo)return;
      const rows=history(trial.device);
      box.replaceChildren();
      const summary=document.createElement('summary');
      summary.textContent=t('History','Geçmiş')+' · '+gear[trial.device]+' · '+(rows?.length??'—');
      box.append(summary);
      if(!rows||!rows.length){
        const p=document.createElement('p');
        p.textContent=rows?t('No saved trials.','Kayıtlı test yok.'):t('History unavailable.','Geçmişe erişilemiyor.');
        box.append(p);
        return;
      }
      for(const [i,row] of rows.entries()){
        const item=document.createElement('div');
        item.className='blindRecord';
        const label=document.createElement('div'),stamp=document.createElement('b');
        stamp.textContent=role(row.choice)+' · '+new Date(row.at).toLocaleString(t('en-GB','tr-TR'),{
          day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
        const names=document.createElement('div');
        names.textContent=row.pair.map(p=>p.name).join(' / ');
        label.append(stamp,names);
        const remove=document.createElement('button');
        remove.textContent=t('Remove','Sil');
        remove.onclick=e=>{
          if(!e.isTrusted||pending||!dialog.open)return;
          if(!remove.dataset.confirm){
            remove.dataset.confirm='true';
            remove.textContent=t('Confirm','Onayla');return;
          }
          const fresh=history(trial.device);
          if(!fresh||JSON.stringify(fresh[i])!==JSON.stringify(row)){list();return;}
          fresh.splice(i,1);
          if(store(trial.device,fresh))list();
          else remove.textContent=t('Failed','Hata');
        };
        item.append(label,remove);box.append(item);
      }
    }
    function layout(){
      dialog.lang=w.X8Locale.get();
      dialog.innerHTML=
        '<div class="blindTop"><h2 id="blindTitle">'+t('Blind A/B','Kör A/B')+'</h2>'+
          '<span>'+icon(trial.device==='t5'?'hp':'spk')+gear[trial.device]+'</span></div>'+
        '<div class="blindBody">'+
          '<div id="blindEstimate"><div>'+icon('activity')+t('Estimated level gap','Tahmini seviye farkı')+'</div><b id="blindGap"></b></div>'+
          '<div id="blindPlayers">'+letters.map(l=>
            '<button id="blindPlay'+l+'" aria-pressed="false"><b>'+l+'</b><span></span></button>').join('')+'</div>'+
          '<p id="blindStatus" role="status"></p>'+
          '<div id="blindDecision"><h3>'+t('Which do you prefer?','Hangisini tercih edersin?')+'</h3>'+
            '<div><button id="blindPickA">A</button><button id="blindTie">'+role(2)+'</button><button id="blindPickB">B</button></div>'+
            '<p>'+t('Voting restores the saved preset.','Oy verince kayıtlı profil geri yüklenir.')+'</p></div>'+
          '<div id="blindReveal" hidden></div>'+
          '<details id="blindAbout"><summary>'+t('Level matching','Seviye eşleme')+'</summary>'+
            '<p>'+t('Estimated with pink noise. Only temporary preamps are lowered. The X8 volume stays fixed. Actual music levels may differ.',
            'Pembe gürültü tahmini. Yalnızca geçici ön kazanç düşürülür. X8 sesi sabit kalır. Müzikte seviye farkı değişebilir.')+'</p></details>'+
          '<details id="blindHistory"></details></div>'+
        '<div class="blindBottom"><button id="blindClose"></button>'+
          '<button id="blindAgain" hidden>'+icon('refresh')+t('New trial','Yeni test')+'</button></div>';
      $('blindGap').textContent=Number.isFinite(trial.gap)?fmt(trial.gap,2):'—';
      const bind=(id,fn)=>{
        const b=$(id);
        let pressed=false;
        b.onpointerdown=e=>{pressed=e.isTrusted&&e.isPrimary&&!pending&&!b.disabled;};
        b.onpointercancel=()=>{pressed=false;};
        b.onclick=e=>{
          const accepted=pressed||e.detail===0;
          pressed=false;
          if(accepted&&e.isTrusted&&dialog.open&&!b.disabled&&!pending&&!document.hidden)fn();
        };
      };
      letters.forEach((l,i)=>{
        bind('blindPlay'+l,()=>request(i));
        bind('blindPick'+l,()=>vote(i));
      });
      bind('blindTie',()=>vote(2));
      bind('blindClose',back);
      bind('blindAgain',()=>{
        if(!consistent()||view().previewActive){close();return;}
        start();
      });
      list();
    }

    function render(message){
      const {demo,heard,active,stopped,completed}=trial;
      const playing=!stopped&&!completed;
      $('blindPlayers').hidden=$('blindDecision').hidden=!playing;
      $('blindAgain').hidden=!completed;
      $('blindReveal').hidden=!completed;
      $('blindClose').disabled=!!pending;
      $('blindClose').textContent=playing&&active!==null?t('Restore & close','Geri al ve kapat'):t('Close','Kapat');
      for(const [i,l] of letters.entries()){
        const b=$('blindPlay'+l);
        b.disabled=!!pending||!playing;
        b.setAttribute('aria-pressed',String(active===i));
        b.querySelector('span').textContent=pending?.side===i?t('Sending…','Gönderiliyor…'):
          active===i?t('Selected','Seçili'):heard.has(i)?t('Switch','Geçiş yap'):t('Listen','Dinle');
      }
      for(const id of ['blindPickA','blindPickB','blindTie'])$(id).disabled=!!pending||!playing||heard.size!==2;
      const state=$('blindStatus');
      state.classList.toggle('blindWarning',!!stopped);
      state.textContent=message||(
        pending?.restore?t('Restoring the saved preset…','Kayıtlı profil geri yükleniyor…'):
        demo?t('Silent demo · No votes saved.','Sessiz demo · Oylar kaydedilmez.'):
        heard.size===2?t('Switch freely. Choose by ear.','İstediğin gibi geçiş yap. Dinleyerek seç.'):
        heard.size?t('Now listen to the other version.','Şimdi diğerini dinle.'):
          t('Play the same passage for A and B.','A ve B için aynı bölümü dinle.'));
    }
    function consistent(){
      const v=view();
      return !document.hidden&&v===trial.owner&&context(v)===trial.context&&v.state.msgCount===trial.counter;
    }
    function request(side,choice=null){
      if(pending||trial.stopped||trial.completed)return;
      const restore=side===null;
      if(!consistent()||view().previewActive!==(trial.active!==null)){interrupt();return;}
      if(!allowed()){
        if(restore&&choice===null)interrupt();
        else render(t('Waiting for the X8. Try again.','X8 bekleniyor. Tekrar dene.'));
        return;
      }
      pending={side,choice,restore};
      render();
      // Demo replies synchronously, so all state must be ready before send.
      if(!send(restore?{op:'restore'}:{op:'audition',preset:trial.curves[trial.order[side]]}))interrupt();
    }
    function vote(side){
      if(trial.heard.size===2)request(null,side===2?2:trial.order[side]);
    }
    function result(ok,preview){
      if(!dialog.open||!pending)return;
      const job=pending;pending=null;
      const v=view();
      if(!ok||preview===job.restore||document.hidden||v!==trial.owner||context(v)!==trial.context){
        interrupt();return;
      }
      trial.counter=v.state.msgCount;
      if(!job.restore){
        trial.active=job.side;
        trial.heard.add(job.side);render();return;
      }
      if(job.choice===null){close();return;}
      trial.completed=true;
      const saved=!trial.demo&&!trial.control&&save(trial,job.choice);
      const rows=trial.order.map((index,i)=>'<div><b>'+letters[i]+'</b><span>'+role(index)+'</span>'+
        '<span>'+fmt(trial.curves[index].preamp)+'</span></div>');
      $('blindReveal').innerHTML='<h3>'+t('Your choice','Seçimin')+' · '+role(job.choice)+'</h3>'+rows.join('');
      list();
      render(trial.demo?t('Silent demo · No vote saved.','Sessiz demo · Oy kaydedilmedi.'):
        trial.control?t('Identical curves · No vote saved.','Aynı eğriler · Oy kaydedilmedi.'):
        saved?t('Restore sent · Vote saved on phone.','Geri alma gönderildi · Oy telefona kaydedildi.'):
        t('Restore sent · Could not save vote.','Geri alma gönderildi · Oy kaydedilemedi.'));
    }
    function interrupt(){
      if(!dialog.open||trial.completed||trial.stopped)return;
      trial.stopped=true;pending=null;
      render(t('Trial interrupted. No vote saved. Check the X8 and restore the preset in Studio if needed.',
        'Test kesildi. Oy kaydedilmedi. X8’i kontrol et ve gerekirse Studio’da profili geri yükle.'));
    }
    function close(){
      if(!dialog.open)return;
      const stopped=trial.stopped;
      dialog.close();dialog.replaceChildren();trial=pending=null;
      if(focus?.isConnected)focus.focus({preventScroll:true});
      focus=null;done(stopped);
    }
    function back(){
      if(!dialog.open)return false;
      if(!pending){
        if(!trial.stopped&&!trial.completed&&trial.active!==null)request(null);
        else close();
      }
      return true;
    }
    function start(){
      Object.assign(trial,{order:shuffle(),active:null,heard:new Set(),completed:false,stopped:!!trial.error});
      layout();
      render(trial.error==='curve'?t('Use two supported curves with manual preamps and a valid PCM signal.',
        'Manuel ön kazançlı iki uyumlu eğri ve geçerli bir PCM sinyali kullan.'):
        trial.error==='budget'?t('Cannot match levels within the −15 dB preamp limit. Reduce boosts or trim.',
          '−15 dB ön kazanç sınırında seviyeler eşlenemiyor. Artışı veya zayıflatmayı azalt.'):'');
    }
    function open({original,edited,device,rate,demo}){
      const owner=view(),stamp=context(owner);
      if(dialog.open||!Object.hasOwn(gear,device)||!stamp||owner.previewActive||!allowed()||
          owner.demo!==demo||owner.state.output!==(device==='t5'?2:0)||
          rate!==w.X8LiveModel.rate(owner.state))return false;
      trial={...match(original,edited,rate),device,rate,demo,drafts:[original,edited],
        owner,context:stamp,counter:owner.state.msgCount};
      focus=document.activeElement;
      start();dialog.showModal();
      return true;
    }
    dialog.oncancel=e=>{e.preventDefault();back();};
    return {open,result,interrupt,close,back,isOpen:()=>dialog.open};
  }
  w.X8BlindTest=Object.assign(blindTest,{match});
})(window);
