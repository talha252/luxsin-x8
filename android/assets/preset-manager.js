'use strict';
// Frozen view of one output. Only a reviewed operation leaves this pane.
// Name-based firmware commands must not turn a new copy into an overwrite.
window.X8PresetManager=function(host,{bank,state,draft,backup,safety,choose,edit,submit,snapshot,openSave,selectedName}){
  const tr=window.X8Locale.get()==='tr', t=(a,b)=>tr?b:a;
  const rows=Array.isArray(bank?.peq)?bank.peq:[];
  const hasCopy=copy=>Array.isArray(copy?.bank?.peq)&&copy.bank.peq.length>0;
  const current=bank?.peqSelect, modern=Number.isInteger(state?.version)&&state.version>=29;
  const activeLabel=t('Selected','Seçili'),copyLabel=t('Copy','Kopya');
  const original=JSON.stringify(bank);
  const clone=p=>JSON.parse(JSON.stringify(p));
  const key=s=>String(s??'').normalize('NFKC').trim().toUpperCase().toLowerCase().normalize('NFKC');
  const names=new Set(rows.map(r=>key(r?.name)));
  const capacity=50,full=rows.length>=capacity;
  const readable=p=>p&&!p.invalid&&typeof p.name==='string'&&Array.isArray(p.filters);
  const knownSelection=Number.isInteger(current)&&current>=0&&current<rows.length&&
    (state?.peqSelect===undefined||state.peqSelect===current);
  const validBank=knownSelection&&rows.every(readable)&&names.size===rows.length&&!names.has('');
  const conflict=t('Choose a different name. This one already exists.','Bu ad zaten var. Başka bir ad seçin.');
  const noSpace=t('All 50 slots are in use.','50 yuvanın tamamı dolu.');
  const changed=t('Refresh the X8 list before trying again.','Tekrar denemeden önce X8 listesini yenileyin.');
  const incomplete=!knownSelection?changed:t('Check unreadable or duplicate names in Luxsin first.','Önce Luxsin’de okunamayan veya yinelenen adları kontrol edin.');
  const title=p=>p?.name||t('Unnamed preset','İsimsiz profil');
  const number=i=>String(i+1).padStart(2,'0');
  const describe=p=>!readable(p)?t('Unreadable','Okunamadı'):
    (p.filters.length+t(p.filters.length===1?' band':' bands',' bant'))+'  ·  '+
    (p.autoPre===1?t('Auto preamp','Otomatik ön kazanç'):Number.isFinite(p.preamp)?
    String(p.preamp).replace('.',tr?',':'.').replace('-','−')+' dB':'—');
  const panel=document.createElement('section');
  panel.className='pmPanel';panel.setAttribute('translate','no');
  host.replaceChildren(panel);
  let prior=null,busy=false;
  function add(parent,tag,style,value){
    const node=document.createElement(tag);
    if(style)node.className=style;
    if(value!==undefined)node.textContent=value;
    parent.append(node);
    return node;
  }
  function button(parent,id,text,fn,style='',disabled=false){
    const b=add(parent,'button',style,text);
    if(id)b.id=id;
    b.type='button';b.disabled=disabled;
    b.addEventListener('click',event=>{
      if(!event.isTrusted||!b.isConnected||!host.contains(b)||busy||b.disabled)return;
      fn(b);
    });
    return b;
  }
  function back(){
    if(!prior||busy)return false;
    prior();return true;
  }
  function start(label,previous){
    prior=previous;panel.replaceChildren();
    const bar=add(panel,'div','pmBar');
    if(prior)button(bar,'pmBack',t('‹ Back','‹ Geri'),back);
    const heading=add(bar,'h3','',label);
    heading.tabIndex=-1;
    if(panel.isConnected)heading.focus({preventScroll:true});
    const dialog=panel.closest('dialog');
    if(dialog)dialog.scrollTop=0;
    host.scrollTop=0;
    return bar;
  }
  function lines(p){
    const card=add(panel,'div','pmCard');
    add(card,'bdi','pmName',title(p));
    add(card,'p','',describe(p));
    const fields=[p.brand,p.model,p.target,p.form].filter(s=>typeof s==='string'&&s.trim());
    if(fields.length)add(card,'p','',fields.join(' · '));
  }
  function confirm(label,detail,warning,action,previous,run,danger=false){
    start(label,previous);
    const box=add(panel,'div','pmCard');
    add(box,'bdi','pmName',detail);
    add(box,'p',danger?'pmDanger':'',warning);
    const row=add(panel,'div','pmGrid');
    button(row,'pmCancel',t('Cancel','Vazgeç'),previous);
    const msg=add(panel,'p','pmDanger');msg.setAttribute('role','alert');
    const apply=button(row,'pmConfirm',action,()=>{
      if(!document.hasFocus()||document.hidden||original!==JSON.stringify(bank)){
        msg.textContent=changed;apply.disabled=true;return;
      }
      busy=true;apply.disabled=true;
      try{
        if(run()!==false)return;
      }catch(_){}
      busy=false;msg.textContent=changed;
    },danger?'pmRemove':'pmGold');
    apply.setAttribute('aria-describedby','pmReviewInfo');box.id='pmReviewInfo';
  }
  function invalid(name){
    if(!name||name.length>80||!key(name)||/[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/.test(name)||
       /[\ud800-\udfff]/u.test(name))return t('Use 1 to 80 visible characters.','1–80 görünür karakter kullanın.');
    if(names.has(key(name)))return conflict;
    return '';
  }
  function suggested(p){
    const base=title(p).trim();
    if(!invalid(base))return base;
    for(let i=1;i<=capacity+1;i++){
      const suffix=' '+copyLabel+(i===1?'':' '+i);
      const name=base.slice(0,80-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix;
      if(!invalid(name))return name;
    }
    return '';
  }
  function save(p,previous,slot=null,typed=null){
    const rename=slot!==null;
    if(!readable(p)||!validBank||(!rename&&full)){list();return;}
    const label=rename?t('Rename preset','Adı değiştir'):t('Save as new','Yeni olarak kaydet');
    start(label,previous);
    lines(p);
    const wrap=add(panel,'label','pmField',t('New name','Yeni ad'));
    const field=add(wrap,'input');field.id='pmName';field.maxLength=80;
    field.spellcheck=false;field.autocomplete='off';field.setAttribute('autocapitalize','off');
    field.value=typed??(rename?p.name:suggested(p));
    const note=add(panel,'p','pmInfo');note.id='pmNameHint';note.setAttribute('role','status');
    field.setAttribute('aria-describedby',note.id);
    const review=button(panel,'pmReview',t('Review','İncele'),()=>{
      const name=field.value.trim();
      if(invalid(name)){check();return;}
      const operation=rename?{op:'rename',slot,name}:
        {op:'create',preset:{...clone(p),name,canDel:1,autoPre:p.autoPre??0}};
      confirm(label,rename?title(p)+'  →  '+name:name,
        rename?t('This changes the name on the X8. The filters stay the same.','X8’de yalnızca ad değişir. Filtreler aynı kalır.'):
        describe(p)+t(' · Create a separate X8 preset. Existing presets stay intact.',' · X8’de ayrı bir profil oluşturulur. Mevcut profiller korunur.'),
        rename?t('Rename','Değiştir'):t('Create preset','Profil oluştur'),
        ()=>save(p,previous,slot,name),()=>submit(operation));
    },'pmGold pmWide');
    function check(){
      const error=invalid(field.value.trim());
      const untouched=rename&&field.value===p.name;
      note.textContent=untouched?t('Enter a different name.','Farklı bir ad girin.'):
        error||t('Existing presets will stay intact.','Mevcut profiller korunur.');
      review.disabled=!!error;
      note.classList.toggle('pmDanger',!!error&&!untouched);
      field.setAttribute('aria-invalid',String(!!error&&!untouched));
    }
    field.oninput=check;check();
  }
  function details(i,fromBackup){
    const p=(fromBackup?fromBackup.bank.peq:rows)[i];
    const previous=()=>list(fromBackup);
    const here=()=>details(i,fromBackup);
    const selected=!fromBackup&&i===current;
    const editable=!fromBackup&&p.canDel===1&&validBank;
    start((fromBackup?t('Backup','Yedek'):t('Preset','Profil'))+' '+number(i)+(selected?' · '+activeLabel:''),previous);
    lines(p);
    const grid=add(panel,'div','pmGrid');
    button(grid,'pmChoose',t('Use as B','B olarak seç'),()=>choose(clone(p),fromBackup?-1:i),'pmMint');
    const canEdit=window.X8CurveEditor?.canEdit(p)??true;
    button(grid,'pmEdit',t('Edit a copy','Kopyayı düzenle'),()=>edit(clone(p)),'',!canEdit);
    if(!canEdit)add(panel,'p','pmInfo',t('Editing requires a manual preamp and peak filters.','Düzenlemek için manuel ön kazanç ve tepe filtreleri gerekir.'));
    button(grid,'pmDuplicate',fromBackup?t('Recover as new','Yeni olarak geri al'):t('Duplicate','Kopyala'),
      ()=>save(p,here),'',full||!validBank);
    if(!fromBackup&&!selected)button(grid,'pmSelect',t('Select on X8','X8’de seç'),()=>{
      confirm(t('Switch preset','Profil değiştir'),title(rows[current])+'  →  '+title(p),
        t('The listening level can change. PEQ stays as it is.','Ses seviyesi değişebilir. PEQ anahtarı aynı kalır.'),
        t('Select on X8','X8’de seç'),here,()=>submit({op:'select',slot:i}));
    },'',!validBank);
    if(!validBank||full)add(panel,'p','pmInfo',!validBank?incomplete:noSpace);
    if(!editable)return;
    if(modern){
      button(grid,'pmRename',t('Rename','Adı değiştir'),()=>save(p,here,i));
      const move=add(panel,'div','pmGrid');
      for(const up of [true,false]){
        const to=i+(up?-1:1);
        const action=up?t('Move up','Yukarı taşı'):t('Move down','Aşağı taşı');
        button(move,up?'pmPrev':'pmNext',(up?'↑ ':'↓ ')+action,()=>{
          confirm(t('Move preset','Profili taşı'),title(p)+' · '+number(i)+'  →  '+number(to),
            t('Swap places with ','Şu profille yer değiştirir · ')+title(rows[to]),
            action,here,()=>submit({op:'move',slot:i,to}));
        },'',!rows[to]);
      }
    }else add(panel,'p','pmInfo',t('Rename and reorder require newer X8 software.','Ad ve sıra değişikliği için daha yeni X8 yazılımı gerekiyor.'));
    if(!selected)button(panel,'pmDelete',t('Delete from X8','X8’den sil'),()=>{
      confirm(t('Delete this preset?','Profil silinsin mi?'),number(i)+' · '+title(p),
        t('The X8 will remove this preset from this output.','Bu profil seçili çıkıştan silinecek.'),
        t('Delete preset','Profili sil'),here,()=>submit({op:'delete',slot:i}),true);
    },'pmDanger pmWide');
  }
  function list(fromBackup=null){
    const data=fromBackup?fromBackup.bank.peq:rows;
    const label=fromBackup===safety?t('Before last change','Son değişiklik öncesi'):t('Phone backup','Telefon yedeği');
    const bar=start(fromBackup?label:t('X8 presets','X8 profilleri'),fromBackup?()=>list():null);
    add(bar,'span','pmCount',String(data.length)+(fromBackup?'':' / '+capacity));
    if(fromBackup){
      const date=new Date(fromBackup.at);
      if(Number.isFinite(date.getTime()))add(panel,'p','pmInfo',date.toLocaleString(tr?'tr-TR':'en-GB'));
    }else{
      if(draft)button(panel,'pmSave',t('Save B as new','B’yi yeni profil olarak kaydet'),()=>save(draft,()=>list()),'pmGold pmWide',full||!validBank||!readable(draft));
      if(!validBank||full)add(panel,'p','pmInfo',!validBank?incomplete:noSpace);
      const grid=add(panel,'div','pmGrid');
      button(grid,'pmBackup',t('Back up','Yedekle'),()=>{
        if(!hasCopy(backup)){snapshot();return;}
        confirm(t('Replace phone backup?','Telefon yedeği yenilensin mi?'),
          t('Current X8 presets','Mevcut X8 profilleri')+' · '+rows.length,
          t('This replaces your previous phone backup for this output. Nothing changes on the X8.',
            'Bu çıkışın önceki telefon yedeği değişecek. X8’de değişiklik yapılmaz.'),
          t('Back up','Yedekle'),()=>list(),snapshot);
      },'',!validBank||!rows.length);
      button(grid,'pmBrowse',t('View backup','Yedeği aç'),()=>list(backup),'',!hasCopy(backup));
      if(hasCopy(safety))button(panel,'pmSafety',t('Before last change','Son değişiklik öncesi'),()=>list(safety),'pmWide');
    }
    if(!data.length){add(panel,'p','pmInfo',t('No presets found.','Profil bulunamadı.'));return;}
    let search;
    if(data.length>6){
      search=add(panel,'input','pmSearch');search.type='search';search.id='pmSearch';
      search.placeholder=t('Search presets','Profil ara');search.setAttribute('aria-label',search.placeholder);
    }
    const body=add(panel,'div','pmList');
    const buttons=data.map((p,i)=>{
      const b=button(body,'',null,()=>details(i,fromBackup),'pmRow',!readable(p));
      b.dataset.pmSlot=i;
      add(b,'span','pmNumber',number(i));
      const text=add(b,'span','pmText');
      add(text,'bdi','pmName',title(p));
      add(text,'span','',describe(p));
      const active=!fromBackup&&i===current;
      if(active)b.setAttribute('aria-current','true');
      const saved=!fromBackup&&selectedName&&p?.name===selectedName;
      if(saved)b.classList.add('pmSaved');
      if(active||saved||p?.canDel!==1)add(b,'span','pmTag',active?activeLabel:saved?t('Saved','Kaydedildi'):t('Locked','Kilitli'));
      add(b,'span','pmArrow','›').setAttribute('aria-hidden','true');
      return b;
    });
    if(search){
      const none=add(panel,'p','pmInfo',t('No matches','Sonuç yok'));none.hidden=true;
      search.oninput=()=>{
        const term=key(search.value);
        buttons.forEach((b,i)=>{b.hidden=!key(data[i]?.name).includes(term);});
        none.hidden=buttons.some(b=>!b.hidden);
      };
    }
  }
  if(openSave&&draft)save(draft,()=>list());else list();
  return {back};
};
