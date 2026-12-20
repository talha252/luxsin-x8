'use strict';
// A local draft is independent of playback. Only the workbench supplies a
// listening callback. The tutorial has a separate instance with no transport.
window.X8TouchEQ=function(root,{preset,original,rate,onChange,onCommit}, {read,copyDraft,nextCenter,reserve,limits}) {
 const tr=window.X8Locale.get()==='tr', t=(en,turkish)=>tr?turkish:en, label=t('Band','Bant');
 const clone=o=>JSON.parse(JSON.stringify(o));
 const originalDraft=copyDraft(preset,true);
 const initial=JSON.stringify(originalDraft);
 const effective=()=>copyDraft({...doc,filters:doc.filters.map(f=>f.off?{...f,gain:0}:f)},true);
 const total=()=>doc.filters.reduce((n,f)=>n+reserve(f),0);
 let sampleRate, reference, canPreview=false;
 const unit=root.closest('#eqTutorial')?'practice':'';
 const id=key=>unit+key;
 const $=key=>root.querySelector('#'+id(key));
 const clip=(x,min,max)=>Math.max(min,Math.min(x,max));
 const roundDb=n=>Math.round(n*10)/10||0;
 const format=(n,d=1)=>Number(n).toFixed(d).replace('.',tr?',':'.').replace('-','−');
 const gainText=n=>(n>0?'+':'')+format(n);
 const gain=t('Gain','Kazanç'),freq=t('Frequency','Frekans'),mute=t('Bypassed','Devre dışı');
 const names={4:t('Peak','Tepe'),5:t('Low shelf','Bas rafı'),6:t('High shelf','Tiz rafı')};
 let doc=clone(originalDraft), selected=0, axis='gain', pointer=null, frame=0, positions=[], geometry=null;
 let history=[],future=[],alive=true,nav=null,expanded=false;
 const band=()=>doc.filters[selected];
 const snapshot=()=>({doc:clone(doc),selected,axis});
 const save=prev=>{
   if(JSON.stringify(prev.doc)===JSON.stringify(doc))return;
   history.push(prev);
   future=[];
 };
 const use=s=>{doc=clone(s.doc);selected=s.selected;axis=s.axis};
 function undo(back=true){
   const stack=back?history:future;
   if(!stack.length)return;
   (back?future:history).push(snapshot());use(stack.pop());sync();refresh(true);
 }
 const symbols={
  gain:'M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5',fc:'M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5',
  q:'M2 17h3c4 0 3-12 7-12s3 12 7 12h3',
  look:'M12 3a9 9 0 0 0 0 18c2 0 3-1.5 2-3.5s0-3.5 2-3.5h2c5 0 4-11-6-11ZM7 10v.4M11 7v.4M16 8v.4M7 15v.4',
  full:'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6',
  shrink:'M10 4v6H4M20 10h-6V4M14 20v-6h6M4 14h6v6',
  more:'M5 3v7m0 4v7m7-18v2m0 4v12m7-18v10m0 4v4M3 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 15a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  undo:'M9 5l-6 6 6 6M3 11h10q8 0 8 9'};
 const svgIcon=id=>'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[id]+'"/></svg>';
 const tool=(id,text)=>'<button data-touch="'+id+'" aria-label="'+text+'">'+svgIcon(id)+'<span>'+text+'</span></button>';
 const values=(key,text)=>'<button data-axis="'+key+'" aria-controls="'+id('ruler')+'"><span class="vName">'+text+svgIcon(key)+'</span><output id="'+id('v'+key)+'"></output></button>';
 const field=(name,title,mode='text')=>'<label>'+title+'<input name="'+name+'" autocomplete="off" spellcheck="false" inputmode="'+mode+'"></label>';
 root.className='ceUnified';
 const title=t('More','Ayarlar');
 root.innerHTML=
  '<div class="touchFace"><div class="touchVisual"><div class="touchValues">'+values('fc',freq)+values('gain',gain)+values('q','Q')+'</div>'+
  '<div class="canvasWrap"><svg id="'+id('touchGraph')+'" tabindex="0" class="txtouchGraph" aria-label="'+t('EQ before preamp. Swipe for gain or frequency. Pinch or use plus and minus to zoom, two fingers or arrows to pan, zero to fit.','Ön kazanç hariç EQ. Kazanç veya frekans için kaydır. İki parmakla ya da artı ve eksiyle yakınlaştır, iki parmak veya oklarla kaydır. Sıfırla sığdır.')+'" role="img"></svg>'+
  '<div class="txGraphBar"><button data-touch="margin"><span>'+t('Headroom','Tepe payı')+'</span><output></output></button>'+
  '<button data-touch="fitView" aria-label="'+t('Reset zoom','Yakınlaştırmayı sıfırla')+'" hidden></button>'+
  tool('look',t('Look','Görünüm'))+(unit?'':tool('full',t('Full screen','Tam ekran')))+'</div>'+
  '<p id="'+id('touchHint')+'" class="txtouchHint"></p></div></div>'+
  '<div class="touchTools"><div class="bandRow"><span>'+label+'</span><div  id="'+id('chips')+'" class="txchips" role="group" aria-label="'+label+'"></div></div>'+
  '<div class="tune"><div class="fineLabel"><span id="'+id('fineName')+'" class="txfineName"></span><span id="'+id('fineStep')+'" class="txfineStep"></span></div>'+
  '<div id="'+id('ruler')+'" class="txruler" tabindex="0" role="slider" aria-labelledby="'+id('fineName')+'"><svg id="'+id('wheel')+'" class="txwheel" aria-hidden="true"></svg></div></div>'+
  '<div id="'+id('trimHint')+'" class="txtrimHint" hidden><span id="'+id('trimText')+'" class="txtrimText"></span><button data-touch="fit" data-ce="fit" id="'+id('fit')+'" class="txfit"></button></div></div>'+
  '<div class="touchBottom">'+tool('undo',t('Undo','Geri al'))+tool('more',title)+'</div></div>'+
  '<dialog class="eqOptions" aria-label="'+title+'" translate="no">'+
  '<div class="optTitle"><h2></h2><button data-ce="done">'+t('Done','Bitti')+'</button></div>'+
  '<div class="optGrid">'+field('fc',freq+' (Hz)','numeric')+field('gain',gain+' (dB)')+
  '<label>'+t('Filter','Filtre')+'<select data-ce="type">'+Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+
  '</select></label>'+field('q',t('Width · Q','Genişlik · Q'),'decimal')+
  field('preamp',t('Preamp (dB)','Ön kazanç (dB)'))+
  '<button data-ce="bypass">'+t('Bypass','Atla')+'</button></div><p class="ceHint" role="status"></p>'+
  '<div class="optActions"><button data-ce="add">'+t('Add band','Bant ekle')+'</button>'+
  '<button data-ce="remove">'+t('Remove band','Bandı kaldır')+'</button>'+
  '<button data-ce="redo">'+t('Redo','Yinele')+'</button><button data-ce="reset">'+t('Reset all','Sıfırla')+'</button></div>'+
  '<p class="ceRate"></p></dialog>';
 const face=root.firstElementChild,graph=$('touchGraph'),ruler=$('ruler'),chips=$('chips');
 const options=root.querySelector('.eqOptions'),u=face.querySelector('[data-touch=undo]');
 u.dataset.ce='undo';
 const plot=window.X8GraphStudio({root,graph,t,id,format,practice:!!unit});
 const host=root.closest('#eqWorkbench');
 const full=face.querySelector('[data-touch=full]');
 function expand(on){
   if(!host||!full)return;
   expanded=on;
   host.classList.toggle('txFullscreen',on);
   root.classList.toggle('txExpanded',on);
   full.innerHTML=svgIcon(on?'shrink':'full');
   full.setAttribute('aria-label',on?t('Exit full screen','Tam ekrandan çık'):t('Full screen','Tam ekran'));
   full.setAttribute('aria-pressed',String(on));
   full.focus({preventScroll:true});
   draw();
 }
 const controls=Array.from(face.querySelectorAll('[data-axis]'));
 const btn=key=>options.querySelector('[data-ce="'+key+'"]');
 const fields=Array.from(options.querySelectorAll('input'));
 const setting=el=>el.name==='preamp'?doc:band();
 const value=el=>{
   const n=read(el.name,el.value.replace('−','-'));
   return el.name==='q'&&band().type!==4&&n>.71?null:n;
 };
 const invalid=()=>fields.find(el=>value(el)===null);
 const local=n=>String(n).replace('.',tr?',':'.');
 let typing=null;
 function sync(){
   for(const el of fields){
     el.value=local(setting(el)[el.name]);
     el.removeAttribute('aria-invalid');
   }
   btn('type').value=String(band().type);
   options.querySelector('h2').textContent=label+' '+(selected+1);
 }
 function setRate(hz){
   const known=Number.isFinite(hz)&&hz>=8000&&hz<=768000;
   sampleRate=known?hz:48000;
   reference=X8EQ.response({...original,preamp:0},sampleRate);
   options.querySelector('.ceRate').textContent=(known?t('Filters','Filtreler'):t('Reference','Referans'))+' · '+local(sampleRate/1000)+' kHz · '+t('Curve before preamp','Ön kazanç hariç eğri');
 }
 function paintChips(ensure){
  if(chips.children.length!==doc.filters.length){
    chips.innerHTML=doc.filters.map((f,i)=>'<button data-band="'+i+'">'+(i+1)+'</button>').join('');
  }
  Array.from(chips.children).forEach((e,i)=>{
    const f=doc.filters[i];e.setAttribute('aria-pressed',String(selected===i));
    e.setAttribute('aria-label',label+' '+(i+1)+', '+f.fc+' Hz, '+(f.off?mute:gainText(f.gain)+' dB'));
    e.classList.toggle('muted',!!f.off);
    e.style.setProperty('--band',plot.colors[i]);
  });
  if(ensure){
    const c=chips.children[selected],l=c.getBoundingClientRect(),r=chips.getBoundingClientRect();
    if(l.left<r.left||l.right>r.right)chips.scrollLeft+=l.left+l.width/2-r.left-r.width/2;
  }
 }
 function scale(){
    const [lo,hi,n]=limits[axis];
    return [lo,axis==='q'&&band().type!==4?.71:hi,n];
 }
 function stepBy(value,n){
   const [lo,hi,precision]=scale();
   band()[axis]=clip((Math.round(value*precision)+n)/precision,lo,hi);
 }
 function drawWheel(){
  const [lo,hi,precision]=scale();
  const w=ruler.clientWidth,h=ruler.clientHeight,fc=axis==='fc',v=band()[axis],step=1/precision;
  if(w<=0||h<=0)return;
  const k=Math.round(v/step),space=11,n=Math.ceil(w/(space*2))+1;
  let html='';
  for(let j=-n;j<=n;j++){
    const x=w/2+j*space,value=(k+j)*step;
    if(value<lo||value>hi)continue;
    const tall=(k+j)%5===0, len=tall?24:13;
    const alpha=Math.max(0,1-(2*Math.abs(j)*space/w)**2);
    html+='<path stroke="'+(tall?'#c2d0d7':'#71808b')+'" stroke-width="'+(tall?2:1.5)+'" opacity="'+alpha+'" d="M'+x+' '+(h-len)/2+'v'+len+'"/>';
  }
  $('wheel').innerHTML=html+'<rect x="'+(w/2-2.5)+'" y="8" width="5" height="'+(h-16)+'" rx="2.5" fill="#89e7c7"/>'+
  '<g fill="none" stroke="#c8d0d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 '+(h/2-5)+'l-5 5 5 5M'+(w-19)+' '+(h/2-5)+'l5 5-5 5"/></g>';
  for(const [key,val] of Object.entries({valuemin:lo,valuemax:hi,valuenow:v,
    valuetext:fc?v+' Hz':axis==='q'?'Q '+format(v,2):gainText(v)+' dB',disabled:!!band().off}))ruler.setAttribute('aria-'+key,val);
 }
 function draw(reveal=false){
  if(!alive)return;
  const docForPlot={...doc,filters:doc.filters.map(f=>f.off?{...f,gain:0}:f)};
  const result=plot.draw({doc:docForPlot,reference,rate:sampleRate,selected,lock:!!(pointer||nav),reveal,cost:total()});
  if(result)({positions,geometry}=result);
  drawWheel();
 }
 function refresh(ensure=false,beforeDraw=null){
  const f=band(),isHz=axis==='fc',cost=total(),unsafe=cost+Math.round(10*doc.preamp)>0;
  if(!options.open)sync();
  const bad=invalid(),inRange=doc.filters.every(b=>b.fc<sampleRate/2);
  graph.dataset.frequency=String(f.fc);graph.dataset.gain=String(f.gain);graph.dataset.q=String(f.q);
  $('vq').textContent=format(f.q,2);
  $('vfc').innerHTML=f.fc+' <small>Hz</small>';
  $('vgain').innerHTML=gainText(f.gain)+' <small>dB</small>';
  controls.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.axis===axis)));
  $('fineName').textContent=axis==='q'?t('Width · Q','Genişlik · Q'):isHz?t('Fine frequency','Hassas frekans'):t('Fine gain','Hassas kazanç');
  $('fineStep').textContent=axis==='q'?t('0.01 per tick','Her çizgi 0,01'):isHz?t('1 Hz per tick','Her çizgi 1 Hz'):t('0.1 dB per tick','Her çizgi 0,1 dB');
  const hint=$('touchHint');
  hint.hidden=!!(inRange&&!f.off&&!pointer?.locked);
  hint.classList.toggle('changing',!!pointer?.locked);
  hint.textContent=f.off?t('Band bypassed · Tap More to enable','Bant kapalı · Ayarlar’dan aç'):
   pointer?.locked?(axis==='q'?t('Q only','Yalnız Q'):isHz?t('Frequency only','Yalnız frekans'):t('Gain only','Yalnız kazanç')):
   t('Drag a point or swipe on the graph','Noktayı sürükle veya grafikte kaydır');
  if(!inRange)hint.textContent=t('Set frequencies below ','Frekans üst sınırı · ')+local(sampleRate/2)+' Hz';
  paintChips(ensure);
  if(!pointer){
   $('trimHint').hidden=!unsafe;
   if(unsafe){
    $('trimText').textContent=cost>150?t('Boosts exceed 15 dB','Artışlar 15 dB’yi aşıyor'):t('More headroom needed','Ön kazancı düşür');
    $('fit').textContent=cost>150?t('Review fix','Çözümü gör'):t('Set to ','Ayarla ')+format(-cost/10)+' dB';
   }
  }
  const off=!!f.off;
  btn('type').disabled=!!bad||off;
  btn('bypass').disabled=!!bad;
  btn('bypass').setAttribute('aria-pressed',String(off));
  btn('add').disabled=!!bad||doc.filters.length>=10;
  btn('remove').disabled=!!bad||doc.filters.length<=1;
  btn('redo').disabled=!!bad||!future.length;
  const dirty=!!bad||JSON.stringify(doc)!==initial;
  btn('reset').disabled=!dirty;
  for(const el of fields)el.disabled=off&&el.name!=='preamp';
  const status=options.querySelector('.ceHint');
  if(bad){
    const [lo,hi,scale]=limits[bad.name];
    const max=bad.name==='q'&&f.type!==4 ? .71 : hi;
    status.textContent=bad.parentElement.firstChild.textContent+' · '+local(lo)+' – '+local(max)+t(' in steps of ',' · Adım ')+local(1/scale);
  }else{
    status.textContent=!inRange?hint.textContent:unsafe?t('Lower the preamp or reduce boosts.','Ön kazancı veya artışları azalt.'):
     t('Headroom ','Pay ')+format((-Math.round(doc.preamp*10)-cost)/10)+' dB';
  }
  status.classList.toggle('ceWarn',!!bad||unsafe||!inRange);
  u.disabled=!history.length||!!pointer;
  const moving=!!(pointer||nav);
  canPreview=!bad&&!unsafe&&inRange&&!moving;
  onChange(canPreview?effective():null,dirty,moving,bad||moving?null:snapshot(),{undo:history.length,redo:future.length});
  // The final graph rebuild and ruler layout can be expensive for ten bands.
  // Validate and commit first, while the gesture and X8 state are still fresh.
  beforeDraw?.();
  if(frame)cancelAnimationFrame(frame);
  if(moving)frame=requestAnimationFrame(()=>draw());
  else draw(ensure);
 }
 function audition(event,previous,releasedAt){
   if(canPreview&&event?.isTrusted&&alive&&root.isConnected&&!options.open&&
      JSON.stringify(previous.doc)!==JSON.stringify(doc))onCommit?.(effective(),releasedAt);
 }
 function pickPoint(e){
  const box=graph.getBoundingClientRect();
  const x=e.clientX-box.left,y=e.clientY-box.top;
  let dist=28,best=selected;
  for(const p of [positions[selected],...positions]){
    if(!p?.visible)continue;
    const d=Math.hypot(p.x-x,p.y-y);
    if(d<dist){best=p.i;dist=d}
  }
  return best;
 }
 function begin(e){
  if(!e.isTrusted||!e.isPrimary||pointer||nav||options.open||e.button!==0||!geometry)return;
  const el=e.currentTarget;
  e.preventDefault();
  if(el===graph)selected=pickPoint(e);
  if(band().off&&el!==graph){refresh(true);return}
  const start=snapshot();
  pointer={el,id:e.pointerId,from:start,x:e.clientX,y:e.clientY,last:{x:e.clientX,y:e.clientY},geo:geometry,locked:'',moved:false};
  el.setPointerCapture(e.pointerId);
  refresh(true);
 }
 function move(e){
  const g=pointer;
  if(nav){
    if(!nav.points.has(e.pointerId))return;
    nav.points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    plot.pinch(nav.geo,nav.start,[...nav.points.values()]);
    if(frame)cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>draw());
    return;
  }
  if(!g||g.id!==e.pointerId||g.locked==='ignore')return;
  g.last={x:e.clientX,y:e.clientY};
  if(band().off)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y,ax=Math.abs(dx),ay=Math.abs(dy);
  const start=g.from.doc.filters[selected];
  if(!g.locked){
    if(Math.max(ax,ay)<6)return;
    g.moved=true;
    if(g.el===ruler&&ay>ax){g.locked='ignore';return}
    if(g.el===graph&&Math.abs(ax-ay)<3&&Math.max(ax,ay)<13)return;
    g.locked=g.el===ruler?axis:ay>=ax?'gain':'fc';
    axis=g.locked;
    graph.dataset.moving=axis;
  }
  const f=band();
  if(g.el===ruler){
    const steps=Math.round(dx/11);
    stepBy(start[axis],steps);
  }else if(axis==='fc'){
    f.fc=clip(Math.round(start.fc*10**(dx*3*g.geo.sx/g.geo.width)),20,20000);
  }else{
    f.gain=clip(roundDb(start.gain-dy*2*g.geo.range*g.geo.sy/g.geo.height),-15,15);
  }
  refresh();
 }
 function nudge(sign,event,releasedAt){
   if(band().off||pointer||nav)return;
   const prev=snapshot();
   stepBy(band()[axis],sign);
   save(prev);refresh(false,()=>audition(event,prev,releasedAt));
 }
 function finish(ok=false,e=null){
  const releasedAt=ok&&e?.isTrusted?performance.now():undefined;
  if(nav){
    if(e&&!nav.points.has(e.pointerId))return;
    const points=nav.points;nav=null;
    for(const pid of points.keys())if(graph.hasPointerCapture(pid))graph.releasePointerCapture(pid);
    refresh();return;
  }
  const g=pointer;if(!g||e&&g.id!==e.pointerId)return;
  pointer=null;
  if(g.el.hasPointerCapture(g.id))g.el.releasePointerCapture(g.id);
  delete graph.dataset.moving;
  if(!ok)use(g.from);
  else if(g.el===ruler&&!g.moved&&e){
    const delta=g.x-ruler.getBoundingClientRect().left-ruler.clientWidth/2;
    if(Math.abs(delta)>8){nudge(delta<0?-1:1,e,releasedAt);return}
  }else save(g.from);
  refresh(true,ok?()=>audition(e,g.from,releasedAt):null);
 }
 const events=new AbortController();
 const opt={signal:events.signal};
 const cancel=()=>finish(false);
 for(const elem of [graph,ruler]){
   elem.onpointerdown=begin;
   elem.onpointermove=move;
   elem.onpointerup=e=>finish(true,e);
   elem.onpointercancel=elem.onlostpointercapture=e=>finish(false,e);
   elem.oncontextmenu=e=>e.preventDefault();
 }
 // A second contact, app switch, or loss of capture must not commit a half gesture.
 window.addEventListener('pointerdown',e=>{
   if(nav){cancel();e.preventDefault();e.stopImmediatePropagation();return}
   if(!pointer||pointer.id===e.pointerId)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.isTrusted||e.pointerType!=='touch'||pointer.el!==graph||e.target!==graph){
     cancel();return;
   }
   // A second finger converts a tentative edit into pure navigation. Keep capture
   // on both contacts and roll the edit back before computing the new viewport.
   const g=pointer;pointer=null;
   graph.setPointerCapture(e.pointerId);
   const points=new Map([[g.id,g.last],[e.pointerId,{x:e.clientX,y:e.clientY}]]);
   nav={geo:g.geo,points,start:[...points.values()]};
   use(g.from);delete graph.dataset.moving;refresh();
 },{capture:true,...opt});
 window.addEventListener('blur',cancel,opt);
 window.addEventListener('pagehide',cancel,opt);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},opt);
 graph.onkeydown=e=>{
   if(!pointer&&!nav&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&plot.key(e)){e.preventDefault();draw()}
 };
 ruler.onkeydown=e=>{
    const delta={ArrowLeft:-1,ArrowDown:-1,ArrowUp:1,ArrowRight:1,PageUp:10,PageDown:-10}[e.key];
    if(delta){e.preventDefault();nudge(delta,e)}
 };
 // Typed edits are local, including when a field loses focus. One visit
 // to a field is a single undo step. Done never initiates playback.
 for(const el of fields){
   el.onblur=()=>{typing=null};
   el.oninput=()=>{
     const n=value(el);
     el.setAttribute('aria-invalid',String(n===null));
     if(n!==null&&setting(el)[el.name]!==n){
       const prev=snapshot();
       setting(el)[el.name]=n;
       if(typing!==el)save(prev);
       typing=el;
     }
     refresh();
   };
 }
 function change(fn){
   const prev=snapshot();
   fn();save(prev);sync();refresh(true);
   return prev;
 }
 function closeOptions(){
   if(plot.closeSheet())return true;
   if(fix.open){fix.close();return true}
   if(!options.open){
     if(expanded&&!pointer&&!nav){expand(false);return true}
     return false;
   }
   if(invalid()){sync();refresh()}
   options.close();return true;
 }
 options.oncancel=e=>{e.preventDefault();closeOptions()};
 btn('done').onclick=()=>{
   const bad=invalid();
   if(bad)bad.focus();else closeOptions();
 };
 btn('type').onchange=e=>{
   const type=Number(e.target.value);
   if(![4,5,6].includes(type)||btn('type').disabled)return;
   change(()=>{band().type=type;if(type!==4&&band().q>.71)band().q=.7});
 };
 btn('bypass').onclick=()=>change(()=>{if(band().off)delete band().off;else band().off=true});
 btn('add').onclick=()=>{
   change(()=>{
     selected=doc.filters.length;
     doc.filters.push({type:4,fc:nextCenter(doc.filters),gain:0,q:1});
     axis='gain';
   });
   closeOptions();
 };
 btn('remove').onclick=()=>{
   change(()=>{doc.filters.splice(selected,1);selected=Math.min(selected,doc.filters.length-1)});
   closeOptions();
 };
 btn('reset').onclick=()=>{
   change(()=>{doc=clone(originalDraft);selected=0;axis='gain'});
   closeOptions();
 };
 btn('redo').onclick=()=>{undo(false);closeOptions()};
 // For excessive boosts, present the proposed reductions before changing
 // the draft. Never rescale during a drag or send a correction implicitly.
 const fix=document.createElement('dialog');
 fix.className='eqOptions';root.append(fix);
 function fit(e){
   const cost=total();
   if(cost<=150){
     const prev=change(()=>{doc.preamp=-cost/10||0});
     audition(e,prev);
     return;
   }
   const adjusted=clone(doc);
   const positive=adjusted.filters.filter(b=>!b.off&&b.gain>0);
   const sum=positive.reduce((n,b)=>n+Math.round(b.gain*10),0);
   const scale=(150-(cost-sum))/sum;
   const changes=positive.map(b=>{
     const was=gainText(b.gain);
     b.gain=Math.floor(Math.round(b.gain*10)*scale)/10;
     return '<p>'+b.fc+' Hz · '+was+t(' to ',' / ')+gainText(b.gain)+' dB</p>';
   });
   adjusted.preamp=-adjusted.filters.reduce((n,b)=>n+reserve(b),0)/10;
   fix.innerHTML='<h2>'+t('Reduce boosts?','Artışlar azaltılsın mı?')+'</h2><p>'+
     t('Reduce these boosts in the draft and set preamp to ','Bu taslakta artışları azalt ve ön kazancı ayarla · ')+
     format(adjusted.preamp)+' dB.</p>'+changes.join('')+'<div class="optActions"><button>'+
     t('Cancel','Vazgeç')+'</button><button data-ce="done">'+t('Adjust copy','Kopyayı ayarla')+'</button></div>';
   fix.querySelector('button').onclick=()=>fix.close();
   fix.querySelector('[data-ce=done]').onclick=()=>{fix.close();change(()=>{doc=adjusted})};
   fix.showModal();
 }
 face.onclick=e=>{
   if(pointer||nav||!alive||options.open||fix.open||plot.isOpen())return;
   const b=e.target.closest('button');if(!b||b.disabled)return;
   const x=b.dataset;
   if(x.touch==='undo'){
     const prev=snapshot();undo();audition(e,prev);
   }
   if(x.touch==='more'){sync();options.showModal();options.scrollTop=0}
   if(x.touch==='fit')fit(e);
   if(x.touch==='look'||x.touch==='margin')plot.openSheet(x.touch==='look',draw,fit);
   if(x.touch==='full')expand(!expanded);
   if(x.touch==='fitView'){plot.reset();draw();graph.focus({preventScroll:true})}
   if(x.band!==undefined){selected=Number(x.band);refresh(true)}
   if(x.axis){axis=x.axis;refresh();ruler.focus({preventScroll:true})}
 };
 const observer=new ResizeObserver(()=>{
   const g=pointer||nav;
   if(g&&(graph.clientWidth!==g.geo.w||graph.clientHeight!==g.geo.h))cancel();
   draw();
 });
 observer.observe(graph);observer.observe(ruler);
 const cleanup=()=>{
   alive=false;events.abort();observer.disconnect();cancelAnimationFrame(frame);
   if(expanded)host.classList.remove('txFullscreen');
   plot.closeSheet();
   if(options.open)options.close();
   if(fix.open)fix.close();
   root.remove();
 };
 const available=()=>alive&&!pointer&&!nav&&!options.open&&!fix.open&&!plot.isOpen()&&!invalid();
 cleanup.snapshot=()=>available()?snapshot():null;
 cleanup.steps=()=>({undo:history.length,redo:future.length});
 cleanup.selected=()=>selected;
 cleanup.load=raw=>{
   if(!available())return false;
   const state=window.X8CurveEditor.snapshot(raw);
   if(!state)return false;
   change(()=>use(state));
   return true;
 };
 cleanup.replaceDraft=raw=>cleanup.load({doc:raw,selected:Math.min(selected,(raw?.filters?.length||1)-1),axis});
 cleanup.undo=()=>{if(!available()||!history.length)return false;undo();return true};
 cleanup.redo=()=>{if(!available()||!future.length)return false;undo(false);return true};
 cleanup.cancelGesture=cancel;
 cleanup.exitFullscreen=()=>{if(expanded)expand(false)};
 cleanup.setRate=hz=>{cancel();setRate(hz);refresh()};
 cleanup.closeOptions=closeOptions;
 setRate(rate);sync();refresh(true);
 return cleanup;
};
