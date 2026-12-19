'use strict';
// All paths are drawn locally. The scales stay cached while the needles move.
window.X8Meters=(()=>{
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  // Palettes recolor the spectrum and the VU faces. Gold reproduces the original look.
  const palettes={
    gold:{ramp:[[87,230,201],[255,198,121]],fill:['#ffc47180','#ffae4210'],glow:'#ffba5185',grid:[145,209,187],
      face:['#ffedbd','#f8d798','#bb8248'],ink:'#382915',hot:'#b53420',needle:'#301e13',tip:'#a62212',bg:['#141d21','#111619'],accent:'#f4c17a'},
    ocean:{ramp:[[30,70,160],[40,160,230],[150,240,255]],fill:['#7fe0ff70','#3aa0ff10'],glow:'#6fd8ff90',grid:[120,190,230],
      face:['#eaf6ff','#c9e3f6','#6e98bd'],ink:'#11263a',hot:'#c8402c',needle:'#0f1f2e',tip:'#d0442c',bg:['#0f1b26','#0b131b'],accent:'#7fd4ff'},
    synthwave:{ramp:[[70,40,200],[200,60,255],[255,90,170],[255,210,120]],fill:['#ff5fc070','#7a3cff10'],glow:'#ff5fd099',grid:[160,110,255],
      face:['#2a1640','#1d0f2e','#0e0718'],ink:'#e9c9ff',hot:'#ff4f9a',needle:'#ffe2f6',tip:'#ff4f9a',bg:['#170f26','#0e0918'],accent:'#ff7fd6'},
    ember:{ramp:[[90,15,10],[220,60,20],[255,160,40],[255,235,160]],fill:['#ffa04080','#ff401010'],glow:'#ff7a2a90',grid:[220,120,90],
      face:['#fff0d8','#f6cf9c','#b86a3a'],ink:'#3a1a0c',hot:'#c22a12',needle:'#2d140a',tip:'#d8321a',bg:['#1e1412','#140d0b'],accent:'#ff9a5a'},
    aurora:{ramp:[[40,60,170],[40,190,200],[110,255,160],[220,255,140]],fill:['#7dffb870','#30c0c010'],glow:'#6effc090',grid:[110,220,200],
      face:['#e8fff4','#c4ecdc','#5f9e8a'],ink:'#0f2a22',hot:'#c03a2c',needle:'#10241e',tip:'#d04030',bg:['#0e1c1d','#0a1314'],accent:'#7ff0c0'},
    ice:{ramp:[[70,80,90],[170,180,190],[245,248,252]],fill:['#ffffff55','#ffffff08'],glow:'#ffffff80',grid:[170,180,190],
      face:['#fbfbfa','#e6e8e9','#a3aaaf'],ink:'#1a1f23',hot:'#c23a2a',needle:'#15191c',tip:'#c23a2a',bg:['#15181b','#0e1013'],accent:'#e4e8ec'},
    forest:{ramp:[[20,70,50],[60,150,80],[170,220,110],[240,240,170]],fill:['#c8f08a70','#5aa05010'],glow:'#b8f07a80',grid:[130,190,130],
      face:['#f3f1d6','#dcdcae','#8c8c58'],ink:'#22260f',hot:'#b03a1c',needle:'#1c1f0c',tip:'#b8401f',bg:['#121a14','#0c120d'],accent:'#c2e88a'},
    prism:{ramp:[[120,80,255],[60,160,255],[60,230,170],[240,230,80],[255,140,60],[255,70,100]],fill:['#ffffff50','#ffffff08'],glow:'#ffffff80',grid:[170,170,200],
      face:['#16181d','#101216','#07080a'],ink:'#d6dbe4',hot:'#ff5a6e',needle:'#f2f4f8',tip:'#ff5a6e',bg:['#121318','#0b0c10'],accent:'#c9b8ff'},
    winamp:{ramp:[[24,132,8],[41,206,16],[189,222,41],[214,181,33],[214,102,0],[239,49,16]],fill:['#5be23a60','#1a840810'],glow:'#7cf04a80',grid:[60,90,60],
      face:['#2c3136','#1f2327','#101214'],ink:'#cfd8c8',hot:'#ef3110',needle:'#e8ece4',tip:'#ef3110',bg:['#0b0d0c','#050605'],accent:'#5be23a'}
  };
  // Blue backlit meter face in the style of the X8's analog VU screens.
  palettes.blueglow={ramp:[[20,40,120],[40,120,255],[160,220,255]],fill:['#6fb6ff70','#2a6cff10'],glow:'#5aaeff90',grid:[90,150,230],
    face:['#3aa0ff','#0b55b8','#02153a'],ink:'#eaf5ff',hot:'#ff5a3c',needle:'#06101e',tip:'#ff5a3c',bg:['#08121f','#03070d'],accent:'#5aaeff'};
  // Winamp 2 base-skin analyzer colors, bottom to top.
  const WINAMP=[[24,132,8],[41,148,0],[49,156,8],[57,181,16],[50,190,16],[41,206,16],[148,222,33],[189,222,41],
    [214,181,33],[222,165,24],[198,123,8],[214,115,0],[214,102,0],[214,90,0],[206,41,16],[239,49,16]];
  // Display-only parameters. Nothing here reaches the analyzer or the X8.
  const params={
    height:{min:.4,max:1.6,step:.05,def:1},
    floor:{min:-96,max:-48,step:1,def:-78},
    rows:{min:12,max:64,step:4,def:32},
    smooth:{min:0,max:.9,step:.05,def:0},
    line:{min:.5,max:2.5,step:.1,def:1},
    glow:{min:0,max:2,step:.1,def:1},
    fill:{min:0,max:2,step:.1,def:1},
    damp:{min:0,max:1,step:.05,def:0},
    bars:{min:8,max:40,step:1,def:19},
    barFall:{min:.5,max:6,step:.1,def:2.5},
    peakFall:{min:.1,max:3,step:.1,def:.6},
    offset:{min:-20,max:20,step:.5,def:0},
    segments:{min:16,max:48,step:1,def:32}
  };
  const choices={render:['mesh','ridges'],color:['depth','frequency','height'],meter:['needle','led','hybrid','winamp'],
    analyzer:['normal','fire','line'],barColor:['winamp','palette']};
  const toggles={grid:true,peak:false,lamp:false,caps:true,pixel:true,x8offset:false};
  const themes={
    classic:{palette:'gold'},
    ocean:{palette:'ocean',color:'height',glow:1.2},
    neon:{palette:'synthwave',color:'frequency',glow:2,line:1.4,peak:true},
    ridgeline:{palette:'ice',render:'ridges',rows:40,grid:false,line:1.3,glow:.4,height:1.2},
    ember:{palette:'ember',color:'height',fill:1.6,smooth:.3,lamp:true},
    aurora:{palette:'aurora',color:'frequency',rows:48,smooth:.4},
    prism:{palette:'prism',color:'frequency',render:'ridges',rows:28,line:1.2},
    winamp:{palette:'winamp',meter:'winamp',color:'height'},
    x8analog:{palette:'blueglow',meter:'needle',damp:.3,color:'height'},
    x8led:{palette:'blueglow',meter:'led',color:'height'},
    x8hybrid:{palette:'blueglow',meter:'hybrid',damp:.3,lamp:true,color:'height'}
  };
  // Fill gaps, clamp ranges and drop unknown keys from a stored or chosen style.
  function normalize(raw){
    const src=raw&&typeof raw==='object'?raw:{};
    const known=(list,key)=>typeof key==='string'&&Object.prototype.hasOwnProperty.call(list,key);
    const out={theme:known(themes,src.theme)||src.theme==='custom'?src.theme:'classic',
      palette:known(palettes,src.palette)?src.palette:'gold'};
    for(const [k,p] of Object.entries(params)){
      const v=src[k];
      out[k]=Number.isFinite(v)?clamp(+(Math.round(v/p.step)*p.step).toFixed(3),p.min,p.max):p.def;
    }
    for(const [k,list] of Object.entries(choices))out[k]=list.includes(src[k])?src[k]:list[0];
    for(const [k,d] of Object.entries(toggles))out[k]=typeof src[k]==='boolean'?src[k]:d;
    return out;
  }
  const preset=name=>normalize({...themes[name],theme:name});
  // Linear blend across any number of RGB stops.
  function ramp(stops,t){
    const x=clamp(t,0,1)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(x)),f=x-i;
    return stops[i].map((c,j)=>Math.round(c+(stops[i+1][j]-c)*f)).join(',');
  }
  let style=normalize();
  const use=s=>{style=normalize(s);return style;};
  function context(canvas){
    const rect=canvas.getBoundingClientRect();
    const ratio=Math.min(2.5,devicePixelRatio||1);
    const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
    if(!w||!h)return null;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    return canvas.getContext('2d');
  }
  const scale=db=>clamp((Math.pow(10,db/20)-.018)/(Math.pow(10,3/20)-.018),0,1);
  const angle=n=>(n-.5)*1.56;
  function polar(n,r){const a=angle(n);return [200+r*Math.sin(a),300-r*Math.cos(a)];}
  function arc(g,from,to,r,width,color){
    g.beginPath();g.arc(200,300,r,angle(from)-Math.PI/2,angle(to)-Math.PI/2);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  function scaleFace(canvas,side,pal){
    const g=canvas.getContext('2d');
    g.scale(canvas.width/400,canvas.height/248);
    const dark=pal.ink,red=pal.hot,zero=scale(0);
    const face=g.createRadialGradient(200,114,10,200,118,245);
    face.addColorStop(0,pal.face[0]);face.addColorStop(.64,pal.face[1]);face.addColorStop(1,pal.face[2]);
    g.fillStyle=face;g.fillRect(0,0,400,248);
    const glass=g.createLinearGradient(0,0,0,248);
    for(const [p,c] of [[0,'#27100093'],[.08,'#8b470b0b'],[.66,'#fffcbb00'],[1,'#3e1d0055']])glass.addColorStop(p,c);
    g.fillStyle=glass;g.fillRect(0,0,400,248);
    arc(g,0,zero,210,4,dark);arc(g,zero,1,210,9,red);
    arc(g,0,zero,187,1.6,dark);arc(g,zero,1,187,1.6,red);
    function mark(n,r1,r2,w,c){
      g.beginPath();g.moveTo(...polar(n,r1));g.lineTo(...polar(n,r2));
      g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    for(let i=-19;i<=3;i++)if(i>=-10||i%2===0)mark(scale(i),210,219,1.6,i<0?dark:red);
    for(let i=0;i<=14;i++)mark(scale(20*Math.log10(i/10)),187,i%2===0?199:193,2,i>=10?red:dark);
    g.textAlign='center';g.textBaseline='middle';
    for(const v of [-20,-10,-7,-5,-3,-2,-1,0,1,2,3]){
      const n=scale(v),c=v<0?dark:red;
      mark(n,209,225,v===0?4:2.8,c);
      const [x,y]=polar(n,245);
      g.save();g.translate(x,y);g.rotate(angle(n));g.fillStyle=c;
      g.font='700 '+(v===0?25:20)+'px Arial';
      g.fillText(v<0?String(-v):v===1?'+1':String(v),0,0);g.restore();
    }
    g.fillStyle=dark;g.font='700 22px Arial';g.fillText('−',...polar(scale(-13.5),245));
    g.font='bold 35px Georgia, serif';g.fillText('VU',200,153);
    g.fillStyle=dark+'cc';g.font='bold 19px Arial';g.fillText(side,200,192);
    g.lineWidth=1.3;g.strokeStyle=dark+'99';
    for(const [x,d] of [[151,26],[223,26]]){g.beginPath();g.moveTo(x,192);g.lineTo(x+d,192);g.stroke();}
    for(const x of [27,373]){
      g.fillStyle=dark+'80';g.beginPath();g.arc(x,224,7,0,Math.PI*2);g.fill();
      g.strokeStyle=pal.face[0];g.lineWidth=1.7;g.beginPath();g.moveTo(x-4,227);g.lineTo(x+4,221);g.stroke();
    }
  }
  // Draws one needle meter at the origin of g. The face is cached per size and palette.
  function needle(side){
    const bg=document.createElement('canvas');
    let face='',over=0;
    return (g,w,h,db)=>{
      const pal=palettes[style.palette];
      if(bg.width!==w||bg.height!==h||face!==style.palette){
        bg.width=w;bg.height=h;face=style.palette;scaleFace(bg,side,pal);
      }
      g.drawImage(bg,0,0);
      g.save();g.scale(w/400,h/248);
      // 0 VU = -18 dBFS on the input. The mechanical scale saturates at +3 VU.
      const n=scale(db+18);
      g.save();g.translate(200,300);g.rotate(angle(n));
      g.shadowColor='#46220091';g.shadowBlur=3;g.shadowOffsetX=3;g.shadowOffsetY=1;
      g.fillStyle=pal.needle;g.beginPath();g.moveTo(-4,-25);g.lineTo(-1.4,-231);
      g.lineTo(1.4,-231);g.lineTo(4,-25);g.fill();
      g.fillStyle=pal.tip;g.fillRect(-1.6,-236,3.2,45);g.restore();
      // Overload lamp: lit above 0 VU and held briefly so short peaks stay visible.
      if(style.lamp){
        const now=performance.now();
        if(db+18>=0)over=now;
        const lit=over&&now-over<600;
        g.beginPath();g.arc(352,38,10,0,Math.PI*2);
        g.fillStyle=lit?pal.hot:pal.ink+'33';
        g.shadowColor=lit?pal.hot:'transparent';g.shadowBlur=lit?14:0;g.fill();g.shadowBlur=0;
        g.lineWidth=2;g.strokeStyle=pal.ink+'88';g.stroke();
      }
      const hub=g.createLinearGradient(0,225,0,249);
      hub.addColorStop(0,'#4c4236');hub.addColorStop(.3,'#211f1d');hub.addColorStop(1,'#080808');
      g.beginPath();g.arc(200,302,73,0,Math.PI*2);g.fillStyle=hub;g.fill();
      g.strokeStyle='#342718';g.lineWidth=4;g.stroke();g.restore();
    };
  }
  function meter(canvas,side){
    const draw=needle(side);
    return db=>{const g=context(canvas);if(g)draw(g,canvas.width,canvas.height,db);};
  }

  // Segmented stereo LED bars from -48 to 0 dBFS with a held peak segment.
  function led(canvas){
    const peak=[-96,-96],held=[0,0];let last=0;
    return (levels,live)=>{
      const g=context(canvas);if(!g)return;
      const p=style,pal=palettes[p.palette],w=canvas.width,h=canvas.height,n=p.segments;
      const now=performance.now(),dt=last&&live?(now-last)/1000:0;last=live?now:0;
      const classic=p.barColor==='winamp',lo=-48;
      const color=i=>{
        if(!classic)return 'rgb('+ramp(pal.ramp,i/(n-1))+')';
        const db=lo+(i+1)*(-lo)/n;
        return db>-3?'#ff4b3a':db>-12?'#f2c43a':'#36d26a';
      };
      g.save();g.clearRect(0,0,w,h);
      g.fillStyle=classic?'#050607':pal.bg[1];g.fillRect(0,0,w,h);
      const pad=w*.03,label=w*.055,x0=pad+label,span=w-x0-pad,gap=Math.max(1,w*.004),seg=(span-gap*(n-1))/n;
      const rowH=h*.27,rows=[h*.1,h*.63];
      g.textAlign='center';g.textBaseline='middle';
      levels.forEach((db,c)=>{
        if(db>=peak[c]){peak[c]=db;held[c]=1;}
        else if(held[c]>0)held[c]-=dt;
        else peak[c]=Math.max(db,peak[c]+p.peakFall*lo*dt);
        const lit=Math.round(clamp((db-lo)/-lo,0,1)*n),top=Math.round(clamp((peak[c]-lo)/-lo,0,1)*n)-1;
        g.fillStyle='#c9d2d6';g.font='700 '+Math.floor(Math.min(rowH*.55,label*1.1))+'px Arial';
        g.fillText(c?'R':'L',pad+label/2,rows[c]+rowH/2);
        for(let i=0;i<n;i++){
          const on=i<lit||(p.caps&&i===top&&top>=0);
          g.globalAlpha=on?1:.13;g.fillStyle=color(i);
          g.fillRect(x0+i*(seg+gap),rows[c],seg,rowH);
        }
        g.globalAlpha=1;
      });
      g.fillStyle='#aab4b8';g.font='500 '+Math.floor(Math.min(h*.13,span*.054))+'px monospace';
      for(const db of [-40,-30,-20,-12,-6,0]){
        const x=x0+(db-lo)/-lo*span;
        g.fillText(db?String(db).replace('-','−'):'0',Math.min(w-pad*1.2,x),h*.5);
      }
      g.restore();
    };
  }

  // X8-style hybrid: the louder channel’s VU needle beside a signal panel.
  function hybrid(canvas){
    const draw=needle('MAX');
    return (db,info)=>{
      const g=context(canvas);if(!g)return;
      const pal=palettes[style.palette],w=canvas.width,h=canvas.height,mw=Math.min(Math.round(h*400/248),Math.round(w*.62));
      const mh=Math.round(mw*248/400);
      g.save();g.clearRect(0,0,w,h);
      const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,pal.bg[0]);bg.addColorStop(1,pal.bg[1]);
      g.fillStyle=bg;g.fillRect(0,0,w,h);
      g.save();g.translate(0,(h-mh)/2);draw(g,mw,mh,db);g.restore();
      const x=mw+w*.04,room=w-x-w*.03;
      const fit=(text,size,weight,family)=>{
        let px=size;g.font=weight+' '+px+'px '+family;
        while(px>8&&g.measureText(text).width>room){px--;g.font=weight+' '+px+'px '+family;}
      };
      g.textAlign='left';g.textBaseline='alphabetic';
      g.fillStyle=pal.accent;fit(info.title,Math.round(h*.12),'600','Arial');g.fillText(info.title,x,h*.24);
      g.fillStyle='#f3f1eb';fit(info.big,Math.round(h*.3),'600','Arial');g.fillText(info.big,x,h*.56);
      g.fillStyle='#b8c1c4';
      info.lines.forEach((line,i)=>{fit(line,Math.round(h*.105),'500','Arial');g.fillText(line,x,h*(.74+i*.15));});
      g.restore();
    };
  }

  // Winamp-style analyzer. Groups the 72 log-spaced bands into bars that rise
  // instantly and fall at a set rate, with peak caps that hold, then drop.
  function analyzer(canvas){
    const px=document.createElement('canvas');
    let bars=null,caps,hold,last=0;
    return (row,live)=>{
      const g=context(canvas);if(!g||!row)return;
      const p=style,pal=palettes[p.palette],n=p.bars,R=p.pixel?16:48,bw=p.pixel?3:6,W=n*(bw+1)-1;
      if(!bars||bars.length!==n){bars=new Array(n).fill(0);caps=new Array(n).fill(0);hold=new Array(n).fill(0);}
      const now=performance.now(),dt=last&&live?(now-last)/1000:0;last=live?now:0;
      for(let b=0;b<n;b++){
        const i0=Math.floor(b*row.length/n),i1=Math.max(i0+1,Math.floor((b+1)*row.length/n));
        let v=-120;for(let i=i0;i<i1;i++)v=Math.max(v,row[i]);
        bars[b]=Math.max(clamp((v-p.floor)/(-7-p.floor),0,1),bars[b]-p.barFall*dt);
        if(bars[b]>=caps[b]){caps[b]=bars[b];hold[b]=.35;}
        else if(hold[b]>0)hold[b]-=dt;
        else caps[b]=Math.max(bars[b],caps[b]-p.peakFall*dt);
      }
      const classic=p.barColor==='winamp';
      const colors=Array.from({length:R},(_,y)=>classic?'rgb('+WINAMP[Math.round(y/(R-1)*(WINAMP.length-1))].join(',')+')':'rgb('+ramp(pal.ramp,y/(R-1))+')');
      if(px.width!==W||px.height!==R){px.width=W;px.height=R;}
      const q=px.getContext('2d');
      q.fillStyle=classic?'#000':pal.bg[1];q.fillRect(0,0,W,R);
      q.fillStyle=classic?'rgb(24,33,41)':'rgba('+pal.grid.join(',')+',.22)';
      for(let x=1;x<W;x+=2)for(let y=1;y<R;y+=2)q.fillRect(x,y,1,1);
      for(let b=0;b<n;b++){
        const h=Math.round(bars[b]*R),x=b*(bw+1);
        for(let y=0;y<h;y++){
          // Normal colors by absolute height, Fire by distance from the bar top, Line by bar height.
          q.fillStyle=colors[p.analyzer==='fire'?R-h+y:p.analyzer==='line'?h-1:y];
          q.fillRect(x,R-1-y,bw,1);
        }
        const c=Math.min(R-1,Math.round(caps[b]*R));
        if(p.caps&&c>0){q.fillStyle=classic?'rgb(150,150,150)':'#ffffffcc';q.fillRect(x,R-1-c,bw,1);}
      }
      g.save();g.imageSmoothingEnabled=false;g.clearRect(0,0,canvas.width,canvas.height);
      g.drawImage(px,0,0,canvas.width,canvas.height);g.restore();
    };
  }

  // Perspective projection of a frequency × age mesh. Draw from back to front
  // so a new ridge occludes the part of the older surface behind it.
  function surface(canvas,rows,view,model,peaks){
    const g=context(canvas);if(!g)return;
    const pal=palettes[style.palette],p=style;
    const w=canvas.width,h=canvas.height,unit=w/canvas.getBoundingClientRect().width;
    // Each frame starts from the default context state so styles never leak between frames.
    g.save();g.clearRect(0,0,w,h);
    const frequency=i=>Math.log(i/30)/Math.log(16000/30);
    const margin=clamp(25*unit/h,.065,.17);
    const depth=clamp(.42+view.pitch*.13,.24,.56);
    const floor=1-margin;
    const shift=view.yaw;
    function project(x,z,y){
      const k=1/(1+z*.62);
      const u=(x-.5)*.862+shift*z*.257;
      const v=(floor-.49-depth*z-y*.55*p.height)+(x-.5)*shift*.078;
      return [w*(.5+u*k),h*(.49+v*k)];
    }
    const ticks=[30,100,500,2000,16000];
    function line(a,b,c,width){
      g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=c;g.lineWidth=width*unit;g.stroke();
    }
    // Depth keeps one color per row. Frequency and height spread the ramp across the row.
    function paint(z,fade,alpha){
      if(p.color==='depth')return 'rgba('+ramp(pal.ramp,Math.pow(fade,4))+','+alpha+')';
      const a=p.color==='frequency'?project(0,z,0):project(.5,z,0);
      const b=p.color==='frequency'?project(1,z,0):project(.5,z,1);
      const grad=g.createLinearGradient(a[0],a[1],b[0],b[1]);
      pal.ramp.forEach((c,i)=>grad.addColorStop(i/(pal.ramp.length-1),'rgba('+c.join(',')+','+alpha+')'));
      return grad;
    }
    const num=rows.length, n=rows[0].length, top=-7, span=top-p.floor;
    const zero=model ? .5 : 0;
    // Perspective grid with logarithmic frequency divisions.
    if(p.grid){
      const grid=pal.grid.join(',');
      for(let i=0;i<=10;i++){
        const z=i/10;
        line(project(0,z,zero),project(1,z,zero),'rgba('+grid+',.13)',.7);
      }
      for(const f of ticks){
        const x=frequency(f);
        line(project(x,0,zero),project(x,1,zero),'rgba('+grid+',.2)',.7);
      }
    }
    const ridges=p.render==='ridges';
    let backdrop;
    if(ridges){backdrop=g.createLinearGradient(0,0,0,h);backdrop.addColorStop(0,pal.bg[0]);backdrop.addColorStop(1,pal.bg[1]);}
    const level=v=>model?clamp(.5+v/(2*model),0,1):clamp((v-p.floor)/span,0,1);
    function curve(verts){
      const path=new Path2D();
      path.moveTo(...verts[0]);
      for(let i=1;i<n-1;i++){
        const a=verts[i],b=verts[i+1];
        path.quadraticCurveTo(a[0],a[1],(a[0]+b[0])*.5,(a[1]+b[1])*.5);
      }
      path.lineTo(...verts[n-1]);
      return path;
    }
    let prior;
    for(let r=num-1;r>=0;r--){
      const row=rows[r],z=r/(num-1),fade=1-z;
      const verts=[];
      for(let i=0;i<n;i++)verts.push(project(i/(n-1),z,level(row[i])));
      const ridge=curve(verts);
      if(ridges){
        // Opaque silhouettes hide older rows behind newer ones.
        const solid=new Path2D(ridge);
        solid.lineTo(...project(1,z,zero));solid.lineTo(...project(0,z,zero));solid.closePath();
        g.fillStyle=backdrop;g.fill(solid);
      }else if(prior&&p.fill){
        const sheet=new Path2D(ridge);
        for(let i=n-1;i>=0;i--)sheet.lineTo(...prior[i]);
        sheet.closePath();
        g.fillStyle=paint(z,fade,Math.min(1,(.025+.065*fade)*p.fill));g.fill(sheet);
      }
      if(!ridges&&prior){
        // Connectors in a row share the same gradient and line width.
        g.beginPath();
        for(let i=0;i<n;i+=3){g.moveTo(...verts[i]);g.lineTo(...prior[i]);}
        g.strokeStyle=paint(z,fade,.09+.22*fade);g.lineWidth=.6*p.line*unit;g.stroke();
      }
      if(!r&&p.fill){
        const fill=new Path2D(ridge);
        fill.lineTo(...project(1,0,zero));fill.lineTo(...project(0,0,zero));fill.closePath();
        const gradient=g.createLinearGradient(0,h*.35,0,h*floor);
        gradient.addColorStop(0,pal.fill[0]);gradient.addColorStop(1,pal.fill[1]);
        g.globalAlpha=Math.min(1,p.fill);g.fillStyle=gradient;g.fill(fill);g.globalAlpha=1;
      }
      g.lineJoin='round';g.strokeStyle=paint(z,fade,r ? (ridges?.35+.55*fade:.17+.52*fade) : 1);
      g.lineWidth=unit*p.line*(r ? .7+.45*fade : 2);
      if(!r&&p.glow){g.shadowBlur=8*unit*p.glow;g.shadowColor=pal.glow;}
      g.stroke(ridge);g.shadowBlur=0;
      prior=verts;
    }
    // Peak hold sits on the newest row and falls slowly.
    if(peaks&&!model&&p.peak){
      const ridge=curve(peaks.map((v,i)=>project(i/(n-1),0,level(v))));
      g.setLineDash([4*unit,3*unit]);g.lineWidth=1.2*unit;g.strokeStyle='#ffffffd0';
      g.stroke(ridge);g.setLineDash([]);
    }
    g.font='500 '+Math.min(w*.035,12*unit)+'px monospace';g.textAlign='center';
    g.fillStyle='#bcc6c7';g.textBaseline='middle';
    ticks.forEach(f=>{
      const [x]=project(frequency(f),0,0);
      g.fillText((f>999?f/1000+'k':f)+(f===16000?' Hz':''),Math.min(w-25*unit,x),h*(1-margin*.35));
    });
    g.restore();
  }
  return {meter,led,hybrid,analyzer,surface,palettes,params,choices,toggles,themes,normalize,preset,use,get style(){return style;}};
})();
