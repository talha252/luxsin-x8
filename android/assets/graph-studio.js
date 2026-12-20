'use strict';
// The viewport and display preferences never become part of a preset or an undo step.
window.X8GraphStudio=function({root,graph,t,id,format,practice}){
 const clip=(x,min,max)=>Math.max(min,Math.min(x,max));
 const colors=['#8cebc9','#80bdff','#ffa48d','#cfacff','#f6d371','#63d6eb','#ff99c9','#b3e877','#f7b978','#93a7fc'];
 const palettes=X8Meters.palettes;
 const labels={gold:t('Classic','Klasik'),ocean:t('Ocean','Okyanus'),synthwave:t('Neon','Neon'),
    ember:t('Ember','Kor'),aurora:t('Aurora','Kutup ışığı'),ice:t('Ice','Buz'),forest:t('Forest','Orman'),
    prism:t('Prism','Prizma'),winamp:'Winamp',blueglow:'X8'};
 const button=key=>root.querySelector('[data-touch="'+key+'"]');
 const margin=button('margin'), zoom=button('fitView'), fit=button('fit');
 const sheet=document.createElement('dialog');
 sheet.className='eqOptions txLook';
 sheet.setAttribute('aria-labelledby',id('txLookTitle'));
 root.append(sheet);
 let palette='gold',layers=true;
 try{
    const pref=JSON.parse(window.X8?.getStudioStyle?.()||'{}');
    if(typeof pref?.palette==='string'&&Object.hasOwn(labels,pref.palette))palette=pref.palette;
    if(typeof pref?.layers==='boolean')layers=pref.layers;
 }catch(_){} // A missing preference must not prevent editing a curve.
 let view={x:0,y:0,scale:1},model=null,range=6,width=0,height=0;
 const left=30,top=20;
 // Normalized logarithmic frequency and linear dB. The pinch midpoint stays anchored.
 const spans=v=>[1/v.scale,1/Math.sqrt(v.scale)];
 function pan(start,dx,dy,factor=1,cx=.5,cy=.5){
    if(!width||!height)return;
    const scale=clip(start.scale*factor,1,16);
    const [sx,sy]=spans(start),[nx,ny]=spans({scale});
    view={scale,x:clip(start.x+(sx-nx)*cx-dx*nx/width,0,1-nx),
          y:clip(start.y+(sy-ny)*cy-dy*ny/height,0,1-ny)};
 }
 function reset(){view={x:0,y:0,scale:1}}
 function pinch(geo,a,b){
    const distance=p=>Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y);
    const mid=(p,dim)=>(p[0][dim]+p[1][dim])/2;
    const rect=graph.getBoundingClientRect();
    const x=mid(a,'x'),y=mid(a,'y'),d=distance(a);
    // Two contacts starting on top of one another may pan, never divide by zero.
    pan(geo.view,mid(b,'x')-x,mid(b,'y')-y,d>=12?distance(b)/d:1,
      clip((x-rect.left-left)/width,0,1),clip((y-rect.top-top)/height,0,1));
 }
 function key(e){
    const move={ArrowUp:[0,36],ArrowDown:[0,-36],ArrowLeft:[48,0],ArrowRight:[-48,0],
      '+':[0,0,1.5],'=':[0,0,1.5],'-':[0,0,1/1.5]}[e.key];
    if(e.key==='0'||e.key==='Home')reset();
    else if(move)pan(view,...move);
    else return false;
    return true;
 }
 const cache=[];
 function single(f,rate,index){
    const key=[rate,f.type,f.fc,f.gain,f.q].join(',');
    if(cache[index]?.key!==key)cache[index]={key,curve:X8EQ.response({preamp:0,filters:[f]},rate)};
    return cache[index].curve;
 }
 const norm=f=>Math.log10(f/20)/3;
 function draw({doc,reference,rate,selected,lock,reveal,cost}){
    const w=graph.clientWidth,h=graph.clientHeight;
    if(!w||!h)return null;
    const p=palettes[palette],accent=p.accent;
    graph.dataset.palette=palette;
    graph.parentElement.style.background='linear-gradient(150deg,'+p.bg[0]+','+p.bg[1]+')';
    const m=X8EQ.response({...doc,preamp:0},rate);
    const sections=doc.filters.map((f,i)=>layers&&f.gain?single(f,rate,i):null);
    const peak=Math.max(...[m,reference,...sections].flatMap(c=>c?c.points.map(pair=>Math.abs(pair[1])):[]));
    if(!lock&&view.scale===1)range=[6,12,18,24,36,48,72].find(n=>n>=peak)||Math.ceil(peak);
    const right=w-20,bottom=h-27;
    width=Math.max(1,right-left);height=Math.max(1,bottom-top);
    const [sx,sy]=spans(view);
    const vertical=db=>(1-db/range)/2;
    const x=f=>left+(norm(f)-view.x)*width/sx;
    const y=db=>top+(vertical(db)-view.y)*height/sy;
    const f=doc.filters[selected];
    // Selecting a band by number should bring it into view. Do not auto-pan during navigation.
    if(reveal&&view.scale>1){
      if(x(f.fc)<left||x(f.fc)>right)view.x=clip(norm(f.fc)-sx/2,0,1-sx);
      const value=m.gainAt?.(f.fc)??f.gain;
      if(y(value)<top||y(value)>bottom)view.y=clip(vertical(value)-sy/2,0,1-sy);
    }
    const visibleX=v=>v>=left-.1&&v<=right+.1;
    const visibleY=v=>v>=top-.1&&v<=bottom+.1;
    let grid='',last=left-32;
    const hz=f=>f<1000?String(f):format(f/1000,f%1000?1:0)+'k';
    const ticks=[20,25,30,35,40,45,50,60,70,80,90,100,120,140,160,180];
    for(const f of [...ticks,...ticks.map(v=>v*10),...ticks.map(v=>v*100),20000]){
      const xx=x(f);
      if(!visibleX(xx))continue;
      const major=[20,100,1000,10000,20000].includes(f);
      const show=major||view.scale>1.5;
      const label=show&&xx-last>=25&&(!visibleX(x(20000))||f===20000||right-xx>24);
      if(!major&&view.scale<2&&![50,200,500,2000,5000].includes(f))continue;
      if(!label&&view.scale>1.5&&xx-last<8)continue;
      grid+='<path d="M'+xx+' '+top+'V'+bottom+'" stroke="currentColor" opacity="'+(label?.14:.055)+'"/>';
      if(label){
        last=xx;
        grid+='<text text-anchor="middle" x="'+xx+'" y="'+(h-8)+'">'+hz(f)+'</text>';
      }
    }
    const yStep=[.25,.5,1,2,3,6,9,12,18,24,36,48,72,100].find(n=>n*height/(sy*2*range)>=Math.min(29,height/2))||range;
    for(let g=-Math.floor(range/yStep)*yStep;g<=range;g+=yStep){
      const yy=y(g);
      if(!visibleY(yy))continue;
      grid+='<path d="M'+left+' '+yy+'H'+right+'" stroke="currentColor" opacity="'+(g===0?.52:.13)+'" '+
        (g===0?'stroke-dasharray="4 4"':'')+'/>';
      const value=format(g,g%1?g%.5?2:1:0);
      grid+='<text text-anchor="end" x="25" y="'+(yy+4)+'">'+(g>0?'+':'')+value+'</text>';
    }
    const positions=doc.filters.map((filter,i)=>{
      const xx=x(filter.fc),yy=y(m.gainAt?.(filter.fc)??filter.gain);
      return {i,x:xx,y:yy,visible:visibleX(xx)&&visibleY(yy)};
    });
    const point=positions[selected];
    const nodes=[...positions].filter(b=>b.visible).sort((a,b)=>Number(a.i===selected)-Number(b.i===selected)).map(b=>{
      const chosen=b.i===selected,crowded=!chosen&&Math.hypot(b.x-point.x,b.y-point.y)<27;
      const off=!!doc.filters[b.i].off,color=off?'#8a989d':colors[b.i];
      return '<g class="'+(chosen?'ceSelected':'')+'" data-node="'+b.i+'" style="--dot:'+color+';--bg:'+p.bg[1]+'" transform="translate('+b.x+','+b.y+')">'+
       (chosen?'<circle r="20" class="txHalo" opacity=".21"/>':'')+
       '<circle r="'+(chosen?14:crowded?6:10.5)+'" stroke-width="1.7" '+(off?'stroke-dasharray="4 3"':'')+'/>'+
       (crowded?'':'<text text-anchor="middle" y="4" font-size="'+(chosen?13:11)+'" font-weight="650" fill="'+(chosen?'#0a1720':color)+'">'+(b.i+1)+'</text>')+'</g>';
    }).join('');
    const line=(c,color,opacity,weight,dash,css)=>{
      if(!c?.points.length)return '';
      const pts=c.points;
      let lo=0,hi=pts.length-1;
      while(lo<hi&&x(pts[lo+1][0])<left)lo++;
      while(hi>lo&&x(pts[hi-1][0])>right)hi--;
      const d='M'+pts.slice(lo,hi+1).map(([fc,db])=>x(fc).toFixed(2)+' '+y(db).toFixed(2)).join('L');
      const area=d+'V'+y(0)+'H'+x(pts[lo][0])+'Z';
      return (css==='ceOriginal'?'':'<path fill="'+color+'" opacity="'+(css==='ceLine'?.085:.12)+'" d="'+area+'"/>')+
       '<path class="'+css+'" fill="none" stroke="'+color+'" opacity="'+opacity+'" stroke-width="'+weight+
       '" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+dash+'" d="'+d+'"/>';
    };
    graph.innerHTML='<defs><clipPath id="'+id('txCrop')+'"><rect x="'+left+'" y="'+top+'" width="'+width+'" height="'+height+'"/></clipPath></defs>'+
      '<g fill="#acb9bf">'+grid+'</g><g clip-path="url(#'+id('txCrop')+')">'+
      sections.map((c,i)=>line(c,colors[i],i===selected?.9:.64,i===selected?2:1.4,'none','txLayer')).join('')+
      line(reference,'#c1d1dc',.8,1.8,'4 5','ceOriginal')+
      '<path stroke="'+colors[selected]+'" stroke-dasharray="3 5" opacity=".65" d="M'+point.x+' '+top+'V'+bottom+'"/>'+
      line(m,accent,1,2.8,'none','ceLine')+'</g><g class="cePoints">'+nodes+'</g>';
    model={reserve:cost/10,preamp:doc.preamp,peak:m.peakDb,peakHz:m.peakHz};
    // Model peak is calculated across the entire response, never just the visible viewport.
    const room=m.peakDb===null?null:-(m.peakDb+doc.preamp);
    const marginText=room===null?'—':format(Math.abs(room)<.05?0:room)+' dB';
    margin.querySelector('output').textContent=marginText;
    margin.classList.toggle('isShort',room!==null&&room<-.00001);
    zoom.hidden=view.scale===1;
    zoom.textContent=format(view.scale)+'×';
    graph.dataset.zoom=String(view.scale);
    graph.dataset.startHz=String(Math.round(20*Math.pow(1000,view.x)));
    return {positions,geometry:{w,h,range,width,height,sx,sy,view:{...view}}};
 }
 const closeSheet=()=>{if(!sheet.open)return false;sheet.close();return true};
 function openSheet(look,redraw,applyFit){
    const row=(name,value)=>'<div class="txRead"><span>'+name+'</span><b>'+value+'</b></div>';
    const db=x=>format(Math.abs(x)<.05?0:x)+' dB';
    const actions=()=>'<button data-look-done>'+t('Done','Bitti')+'</button>';
    sheet.innerHTML='<div class="optTitle"><h2 id="'+id('txLookTitle')+'">'+(look?t('Graph style','Grafik görünümü'):t('Headroom','Tepe payı'))+'</h2>'+actions()+'</div>'+
      (look?'<div class="txPalettes">'+Object.keys(labels).map(k=>
       '<button data-palette="'+k+'"><i style="background:'+palettes[k].accent+'"></i>'+labels[k]+'</button>').join('')+'</div>'+
       '<button data-layers>'+t('Individual bands','Bant eğrileri')+'<i></i></button>'+
       '<p>'+t('Solid line · Draft<br>Dashed line · Original<br>Both curves exclude preamp.',
       'Düz çizgi · Taslak<br>Kesik çizgi · Orijinal<br>Her iki eğri de ön kazancı içermez.')+'</p>':
       row(t('Filter peak','Filtre tepesi'),model?.peak==null?'—':db(model.peak)+' · '+Math.round(model.peakHz)+' Hz')+
       row(t('Preamp','Ön kazanç'),db(model.preamp))+
       row(t('Modeled headroom','Tahmini tepe payı'),margin.querySelector('output').textContent)+
       row(t('Required trim','Gereken kısma'),db(-model.reserve))+
       '<p>'+t('The estimate uses the highest point of the full response plus preamp. It cannot measure clipping. The X8 check reserves all positive gains and a shelf allowance, even for peaks at different frequencies.',
       'Tahminde tüm eğrinin en yüksek noktası ve ön kazanç kullanılır. Bu değer kırpılmayı ölçemez. X8 denetimi, farklı frekanslarda da olsa tüm artışlara ve raf filtrelerine pay ayırır.')+'</p>'+
       (fit.parentElement.hidden?'':'<button data-margin-fit>'+fit.textContent+'</button>'));
    const render=()=>{
      sheet.querySelectorAll('[data-palette]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.palette===palette)));
      sheet.querySelector('[data-layers]')?.setAttribute('aria-pressed',String(layers));
    };
    sheet.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||!sheet.open)return;
      if(b.hasAttribute('data-look-done'))return closeSheet();
      if(b.hasAttribute('data-margin-fit')){closeSheet();applyFit(e);return}
      if(!look)return;
      if(b.hasAttribute('data-layers'))layers=!layers;
      else if(Object.hasOwn(labels,b.dataset.palette))palette=b.dataset.palette;
      else return;
      try{if(!practice)window.X8?.setStudioStyle?.(JSON.stringify({palette,layers}))}catch(_){}
      render();redraw();
    };
    render();sheet.showModal();sheet.scrollTop=0;
 }
 return {draw,pinch,key,reset,colors,openSheet,closeSheet,isOpen:()=>sheet.open};
};
