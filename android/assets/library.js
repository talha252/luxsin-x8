'use strict';
// A single local workspace shared by the AI editor, room display and listening diary.
window.X8Library=function({$,esc,icon,collection:db,ui,studio,edit,editCurve}){
  const hub=$('listeningHub'), body=$('libBody'), main=document.querySelector('main');
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const trName=name=>window.X8Locale.get()==='tr'?name.replace(/^((?:T5|LYD5) )(.+)$/,(_,device,title)=>
    device+({Vocal:'Vokal',Balanced:'Dengeli','Bass trim':'Bas azaltma'}[title]||title)):name;
  let model=db.get().model,page=db.get().page,opener=null,pending='',candidate=null;
  const hint=(message,bad=false)=>{
    const field=$('libMessage');
    field.classList.toggle('warning',bad);field.textContent=message;
    if(message)field.scrollIntoView({block:'nearest'});
  };
  function fault(){
    const error=db.error();
    hint(error==='full'?t('48 versions saved. Back up and remove one to make room.','48 sürüm kayıtlı. Yer açmak için yedek alıp bir sürümü silin.'):
      error==='locked'?t('Could not read the stored library. It has been left untouched.','Kayıtlı arşiv okunamadı. Dosya korundu.'):
      error==='invalid'?t('Check the name, notes and file format.','Adı, notları ve dosya biçimini kontrol edin.'):
      t('Could not save on this phone.','Bu telefona kaydedilemedi.'),true);
  }
  function setLanguage(){
    const next=t('tr','en');
    const saved=db.preferences({lang:next});
    window.X8Locale.set(next);labels();
    // Repaint controls that generate their own icon labels even in the offline demo.
    if(ui.view().state)window.onMonitorChange?.(ui.view(),'language');
    if(!hub.hidden){
      draw();if(!saved)fault();
    }
  }
  function labels(){
    const code=t('TR','EN');
    $('quickLanguage').textContent=$('libLang').textContent=code;
    for(const button of [$('quickLanguage'),$('libLang')])button.setAttribute('aria-label',t('Türkçe','English'));
    const name=t('EQ library','EQ arşivi');
    hub.setAttribute('aria-label',name);
    $('libTitle').textContent=name;$('libDone').textContent=t('Done','Bitti');
    const pages={versions:t('Versions','Sürümler'),listen:'A/B',room:t('Room','Oda'),backup:t('Backup','Yedek')};
    for(const b of hub.querySelectorAll('[data-lib]'))b.textContent=pages[b.dataset.lib];
    hub.querySelector('[data-model=t5] span').textContent=t('T5 · 3rd gen','T5 · 3. nesil');
  }
  function syncEntry(){
    const data=db.get().data;
    const active=data.t5.session||data.lyd5.session;
    const button=$('openLibrary');
    button.querySelector('span').textContent=active?'Resume library':'EQ library';
    button.classList.toggle('inProgress',!!active);
    studio.controls();
  }
  function close(){
    if(hub.hidden)return false;
    candidate=null;hub.hidden=true;body.textContent='';main.inert=$('tabs').inert=false;
    document.body.classList.remove('modalOpen');syncEntry();
    if(opener?.isConnected)opener.focus({preventScroll:true});
    return true;
  }
  function open(key,which){
    if(hub.hidden){
      opener=document.activeElement;
      main.inert=$('tabs').inert=true;document.body.classList.add('modalOpen');hub.hidden=false;
    }
    const state=db.get();
    if(key==='resume'){
      model=state.model;page=state.page;
      for(const id of [model,model==='t5'?'lyd5':'t5']){
        if(state.data[id].session){model=id;page='listen';break;}
      }
    }else{page=key;if(which)model=which;}
    candidate=null;labels();draw();hub.scrollTop=0;
    hub.querySelector('[data-lib="'+page+'"]').focus({preventScroll:true});
    if(db.locked()){page='backup';draw();fault();}
  }
  function navigate(target,device=model){
    if(db.locked()){fault();return;}
    candidate=null;page=target;model=device;
    const saved=db.preferences({model,page});
    draw();hub.scrollTop=0;
    if(!saved)fault();
  }
  function options(m){
    return db.choices(m).map(o=>({...o,name:o.id[0]==='p'?trName(o.name):o.name}));
  }
  function undoButton(){
    if(!db.get().undo)return '';
    return '<button class="libLink" id="libUndo">'+t('Undo','Geri al')+'</button>';
  }
  function bindUndo(){
    if(!$('libUndo'))return;
    $('libUndo').onclick=()=>{
      if(!db.undo()){fault();return;}
      candidate=null;draw();syncEntry();hint(t('Last library change undone.','Arşivdeki son değişiklik geri alındı.'));
    };
  }
  function overlay(a,b){
    const traces=[a,b].map(p=>window.X8EQ.response({...p.preset,preamp:0},48000).points);
    const x=hz=>3+316*Math.log(hz/20)/Math.log(1000);
    const limit=Math.max(4,Math.ceil(Math.max(...traces.flat().map(p=>Math.abs(p[1])))));
    const y=g=>62-g*54/limit;
    const path=pts=>pts.map(([hz,g],i)=>(i?'L':'M')+x(hz).toFixed(1)+' '+y(g).toFixed(1)).join('');
    let grid='';
    for(const f of [20,100,1000,10000,20000]){
      const pos=x(f).toFixed(2);
      grid+='<path d="M'+pos+' 6V118" stroke="#30373c"/><text x="'+pos+'" y="135" text-anchor="'+
        (f===20?'start':f>=10000?'end':'middle')+'">'+(f>=1000?f/1000+'k':f)+'</text>';
    }
    for(const db of [limit,0,-limit]){
      grid+='<text x="350" y="'+(y(db)+4)+'" text-anchor="end">'+(db>0?'+':'')+db+'</text>';
    }
    return '<svg class="libPlot" viewBox="0 0 354 140" role="img" aria-label="'+
      t('A and B modeled filter response, hertz and decibels','A ve B filtre yanıtı, hertz ve desibel')+'">'+grid+
      '<path stroke="#65686a" d="M3 62H319"/><path d="'+path(traces[0])+'" stroke="var(--gold)" stroke-width="2.4"/>'+
      '<path d="'+path(traces[1])+'" stroke="var(--mint)" stroke-width="2" stroke-dasharray="5 4"/></svg>';
  }
  function versions(){
    const group=db.get().data[model], list=options(model);
    const target=id=>list.find(r=>r.id===id);
    const selector=(side,id)=>'<label class="libSelect"><b>'+side+'</b><select id="lib'+side+'" aria-label="'+
      t('Curve ','Eğri ')+side+'">'+list.map(r=>'<option value="'+r.id+'" '+(id===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label>';
    const count=group.versions.length;
    body.innerHTML='<div class="panel libCompare">'+selector('A',group.a)+selector('B',group.b)+
      overlay(target(group.a),target(group.b))+
      '<div class="libLegend"><span>'+t('Filters only','Yalnız filtreler')+' · 48 kHz</span><span>Hz / dB</span></div>'+
      '<button id="startListening">'+t('Listen to this pair','Bu ikiliyi dinle')+icon('next')+'</button></div>'+
      '<div class="row libSaved"><h3>'+t('Saved versions','Kayıtlı sürümler')+' · '+count+'</h3>'+undoButton()+'</div>'+
      (count?'':'<p class="small">'+t('Start with a built-in curve above, or save your own version from AI EQ.','Yukarıdan bir hazır eğri seçin veya AI EQ ile kendi sürümünüzü kaydedin.')+'</p>')+
      '<button class="libPrimary" id="newVersion">'+icon('spark')+t('New AI EQ','Yeni AI EQ')+'</button><div id="versionList"></div>';
    bindUndo();
    $('newVersion').onclick=()=>{close();edit(null,model);};
    $('startListening').onclick=()=>navigate('listen');
    for(const side of ['A','B']){
      $('lib'+side).onchange=e=>{
        const value=e.target.value;
        let {a,b}=group;
        if((side==='A'&&value===b)||(side==='B'&&value===a))[a,b]=[b,a];
        else if(side==='A')a=value;else b=value;
        if(db.pair(model,a,b))versions();else{e.target.value=group[side.toLowerCase()];fault();}
      };
    }
    for(const v of group.versions){
      const card=document.createElement('details');card.className='panel versionItem';
      const dt=new Date(v.at).toLocaleDateString(t('en-GB','tr-TR'),{day:'numeric',month:'short',year:'numeric'});
      card.innerHTML='<summary><span>v'+v.id+'</span><div><strong>'+esc(v.name)+'</strong><p>'+esc(v.note||dt)+'</p></div>'+icon('next')+'</summary>'+
        '<div class="versionEdit">'+(ui.view().state?'<button class="editCurveVersion" aria-haspopup="dialog">'+icon('editCurve')+t('Edit EQ','EQ düzenle')+'</button>':'')+
        '<div class="row"><button class="libLink previewVersion">'+t('Open in AI EQ','AI EQ ile aç')+'</button>'+
        '<button class="libLink chooseVersion">'+t('Use as A','A olarak seç')+'</button></div>'+
        '<label>'+t('Name','Ad')+'<input maxlength="48" class="savedName"></label>'+
        '<label>'+t('Listening notes','Dinleme notları')+'<textarea class="savedNote" maxlength="400" rows="3"></textarea></label>'+
        '<div class="row"><button class="removeVersion">'+t('Remove','Sil')+'</button>'+
        '<button class="libLink editVersion">'+t('Save changes','Değişiklikleri kaydet')+'</button></div></div>';
      const find=cls=>card.querySelector('.'+cls);
      find('savedName').value=v.name;find('savedNote').value=v.note;
      const openCurve=find('editCurveVersion');
      if(openCurve)openCurve.onclick=e=>{
        if(!e.isTrusted||hub.hidden||!ui.view().state)return;
        const {preset,id}=target('v'+v.id);
        editCurve({preset,device:model,phoneId:id});
      };
      find('previewVersion').onclick=()=>{close();edit(v,model);};
      find('chooseVersion').onclick=()=>{
        const id='v'+v.id;
        if(db.pair(model,id,group.b===id?group.a:group.b)){draw();hub.scrollTop=0;}else fault();
      };
      find('editVersion').onclick=()=>{
        if(!db.edit(model,v.id,find('savedName').value,find('savedNote').value)){fault();return;}
        draw();hint(t('Name and notes saved.','Ad ve notlar kaydedildi.'));
      };
      find('removeVersion').onclick=()=>{
        const b=find('removeVersion');
        if(!b.dataset.confirm){b.dataset.confirm='1';b.textContent=t('Confirm removal','Silmeyi onayla');return;}
        if(db.remove(model,v.id)){draw();syncEntry();hint(t('Version removed.','Sürüm silindi.'));}else fault();
      };
      $('versionList').append(card);
    }
  }
  function listen(){
    const g=db.get().data[model],list=options(model);
    // The two curves being compared are the first choices for a new listening session.
    const order=id=>id===g.a?0:id===g.b?1:2;
    window.X8Listen.render({host:body,lang:window.X8Locale.get(),choices:list.sort((a,b)=>order(a.id)-order(b.id)),
      session:g.session,results:g.results,view:ui.view,save:(s,r)=>{
        const ok=db.listen(model,s,r);if(ok)syncEntry();return ok;
      }});
  }
  function pick(kind){
    if(pending)return;
    pending=kind;hint('');
    try{
      if(kind==='export')window.X8Files.exportBackup(db.exportData());
      else window.X8Files.pick(kind);
    }catch(e){pending='';hint(t('Use the Android file picker in X8 Monitor.','X8 Monitor içindeki Android dosya seçicisini kullanın.'),true);}
  }
  function room(){
    window.X8Room.render({host:body,traces:db.get().data.traces,lang:window.X8Locale.get(),choices:options('lyd5'),pick,
      save:(channel,data)=>{
        if(!db.trace(channel,data)){fault();return false;}
        draw();return true;
      }});
  }
  function summary(d){
    const n=Object.values(d.traces).filter(Boolean).length;
    return '<div class="libSummary">'+[['T5',d.t5.versions.length],['LYD 5',d.lyd5.versions.length],
      [t('A/B votes','A/B oyları'),d.t5.results.length+d.lyd5.results.length],[t('Traces','Ölçüm'),n]].map(([label,v])=>
      '<span>'+label+'<strong>'+v+'</strong></span>').join('')+'</div>';
  }
  function backup(){
    body.innerHTML='<div class="panel pad"><div class="row"><h3>'+t('On this phone','Bu telefonda')+'</h3>'+undoButton()+'</div>'+
      summary(db.get().data)+'<p class="small">'+t('Includes versions, notes, saved curve pairs, A/B sessions and room traces. Excludes IP, update token and AI requests.',
      'Sürümler, notlar, eğri çiftleri, A/B oturumları ve oda ölçümleri dahildir. IP, güncelleme anahtarı ve AI istekleri hariçtir.')+'</p>'+
      '<button id="backupExport" class="libPrimary">'+icon('download')+t('Export JSON','JSON dışa aktar')+'</button>'+
      '<button id="backupPick" class="libSecond">'+t('Choose a backup','Yedek seç')+'</button></div>'+
      (candidate?'<div class="panel pad libRestore"><h3>'+t('Selected backup','Seçilen yedek')+'</h3>'+summary(candidate)+
      '<p>'+(db.locked()?t('The stored file is unreadable. Replacing it with this backup cannot be undone.','Kayıtlı dosya okunamıyor. Bu yedekle değiştirme işlemi geri alınamaz.'):
        t('Replace the entire library on this phone? Undo is available until the next change.','Telefondaki tüm arşiv değiştirilsin mi? Bir sonraki değişikliğe kadar geri alabilirsiniz.'))+'</p>'+
      '<button class="libPrimary" id="backupRestore">'+t('Replace library','Arşivi değiştir')+'</button>'+
      '<button class="libSecond" id="backupCancel">'+t('Cancel','Vazgeç')+'</button></div>':'')+
      '<p class="small">'+t('Backups are plain text. Keep files containing personal notes private. Each model holds 48 versions and 32 recent votes.',
        'Yedekler düz metindir. Kişisel notlar içeren dosyaları gizli tutun. Her model için 48 sürüm ve son 32 oy saklanır.')+'</p>';
    bindUndo();
    $('backupExport').disabled=db.locked();
    $('backupExport').onclick=()=>pick('export');
    $('backupPick').onclick=()=>{candidate=null;backup();pick('backup');};
    if(!candidate)return;
    $('backupCancel').onclick=()=>{candidate=null;draw();};
    $('backupRestore').onclick=()=>{
      if(!db.restore(candidate,db.locked())){fault();return;}
      candidate=null;draw();syncEntry();hint(t('Library restored.','Arşiv geri yüklendi.'));
    };
  }
  function draw(){
    hint('');
    for(const b of hub.querySelectorAll('[data-lib]'))b.setAttribute('aria-pressed',String(b.dataset.lib===page));
    for(const b of hub.querySelectorAll('[data-model]'))b.setAttribute('aria-pressed',String(b.dataset.model===model));
    $('libDevices').hidden=page==='room'||page==='backup';
    body.replaceChildren();
    ({versions,listen,room,backup})[page]();
  }
  window.x8FileResult=(kind,ok,raw)=>{
    if(!pending||kind!==pending)return;
    pending='';
    if(hub.hidden)return;
    if(!ok){
      if(raw!=='cancel')hint(t('Could not read or write this file. Check its format and size.','Dosya okunamadı veya yazılamadı. Biçimi ve boyutu kontrol edin.'),true);
      return;
    }
    if(kind==='export'){hint(t('Backup exported.','Yedek dışa aktarıldı.'));return;}
    if(kind==='backup'&&page==='backup'){
      try{candidate=db.parse(raw.replace(/^\uFEFF/,''));backup();$('backupRestore').scrollIntoView({block:'center'});}
      catch(e){candidate=null;hint(t('Invalid backup. The library is unchanged.','Yedek geçersiz. Arşiv değiştirilmedi.'),true);}
      return;
    }
    if(page==='room'&&['left','right'].includes(kind)){
      try{
        const points=window.X8Room.parse(raw.replace(/^\uFEFF/,''));
        if(!db.trace(kind,points)){fault();return;}
        draw();
      }catch(e){hint(window.X8Room.errorMessage(e,window.X8Locale.get()),true);}
    }
  };
  for(const b of document.querySelectorAll('[data-library]'))b.onclick=()=>open(b.dataset.library,studio.device());
  for(const b of hub.querySelectorAll('[data-lib]'))b.onclick=()=>navigate(b.dataset.lib);
  for(const b of hub.querySelectorAll('[data-model]'))b.onclick=()=>navigate(page,b.dataset.model);
  $('quickLanguage').onclick=$('libLang').onclick=setLanguage;
  $('libDone').onclick=close;
  labels();syncEntry();
  return {back:close};
};
