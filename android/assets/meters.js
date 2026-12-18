'use strict';
// All paths are drawn locally. The scales stay cached while the needles move.
window.X8Meters=(()=>{
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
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
  function scaleFace(canvas,side){
    const g=canvas.getContext('2d');
    g.scale(canvas.width/400,canvas.height/248);
    const dark='#382915',red='#b53420',zero=scale(0);
    const face=g.createRadialGradient(200,114,10,200,118,245);
    face.addColorStop(0,'#ffedbd');face.addColorStop(.64,'#f8d798');face.addColorStop(1,'#bb8248');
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
    g.fillStyle='#594127';g.font='bold 19px Arial';g.fillText(side,200,192);
    g.lineWidth=1.3;g.strokeStyle='#7b5933';
    for(const [x,d] of [[151,26],[223,26]]){g.beginPath();g.moveTo(x,192);g.lineTo(x+d,192);g.stroke();}
    for(const x of [27,373]){
      g.fillStyle='#71471c80';g.beginPath();g.arc(x,224,7,0,Math.PI*2);g.fill();
      g.strokeStyle='#ffe2a4';g.lineWidth=1.7;g.beginPath();g.moveTo(x-4,227);g.lineTo(x+4,221);g.stroke();
    }
  }
  function meter(canvas,side){
    const bg=document.createElement('canvas');
    return db=>{
      const g=context(canvas);if(!g)return;
      const w=canvas.width,h=canvas.height;
      if(bg.width!==w||bg.height!==h){bg.width=w;bg.height=h;scaleFace(bg,side);}
      g.drawImage(bg,0,0);
      g.save();g.scale(w/400,h/248);
      // 0 VU = -18 dBFS on the input. The mechanical scale saturates at +3 VU.
      const n=scale(db+18);
      g.save();g.translate(200,300);g.rotate(angle(n));
      g.shadowColor='#46220091';g.shadowBlur=3;g.shadowOffsetX=3;g.shadowOffsetY=1;
      g.fillStyle='#301e13';g.beginPath();g.moveTo(-4,-25);g.lineTo(-1.4,-231);
      g.lineTo(1.4,-231);g.lineTo(4,-25);g.fill();
      g.fillStyle='#a62212';g.fillRect(-1.6,-236,3.2,45);g.restore();
      const hub=g.createLinearGradient(0,225,0,249);
      hub.addColorStop(0,'#4c4236');hub.addColorStop(.3,'#211f1d');hub.addColorStop(1,'#080808');
      g.beginPath();g.arc(200,302,73,0,Math.PI*2);g.fillStyle=hub;g.fill();
      g.strokeStyle='#342718';g.lineWidth=4;g.stroke();g.restore();
    };
  }

  // Perspective projection of a frequency × age mesh. Draw from back to front
  // so a new ridge occludes the part of the older surface behind it.
  function surface(canvas,rows,view,model){
    const g=context(canvas);if(!g)return;
    const w=canvas.width,h=canvas.height,unit=w/canvas.getBoundingClientRect().width;
    g.clearRect(0,0,w,h);
    const frequency=i=>Math.log(i/30)/Math.log(16000/30);
    const margin=clamp(25*unit/h,.065,.17);
    const depth=clamp(.42+view.pitch*.13,.24,.56);
    const floor=1-margin;
    const shift=view.yaw;
    function project(x,z,y){
      const k=1/(1+z*.62);
      const u=(x-.5)*.862+shift*z*.257;
      const v=(floor-.49-depth*z-y*.55)+(x-.5)*shift*.078;
      return [w*(.5+u*k),h*(.49+v*k)];
    }
    const ticks=[30,100,500,2000,16000];
    function line(a,b,c,width){
      g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=c;g.lineWidth=width*unit;g.stroke();
    }
    const num=rows.length, n=rows[0].length;
    // Perspective grid with logarithmic frequency divisions.
    const zero=model ? .5 : 0;
    for(let i=0;i<=10;i++){
      const z=i/10;
      line(project(0,z,zero),project(1,z,zero),'#91d1bb22',.7);
    }
    for(const f of ticks){
      const x=frequency(f);
      line(project(x,0,zero),project(x,1,zero),'#94cfc332',.7);
    }
    let prior;
    for(let r=num-1;r>=0;r--){
      const row=rows[r],z=r/(num-1),fade=1-z;
      const verts=[];
      for(let i=0;i<n;i++){
        const value=model?clamp(.5+row[i]/(2*model),0,1):clamp((row[i]+78)/71,0,1);
        verts.push(project(i/(n-1),z,value));
      }
      const ridge=new Path2D();
      ridge.moveTo(...verts[0]);
      for(let i=1;i<n-1;i++){
        const p=verts[i],b=verts[i+1];
        ridge.quadraticCurveTo(p[0],p[1],(p[0]+b[0])*.5,(p[1]+b[1])*.5);
      }
      ridge.lineTo(...verts[n-1]);
      const warm=Math.pow(fade,4);
      const color=[Math.round(87+168*warm),Math.round(230-32*warm),Math.round(201-80*warm)].join(',');
      if(prior){
        const sheet=new Path2D(ridge);
        for(let i=n-1;i>=0;i--)sheet.lineTo(...prior[i]);
        sheet.closePath();
        g.fillStyle='rgba('+color+','+(.025+.065*fade)+')';g.fill(sheet);
        for(let i=0;i<n;i+=3)line(verts[i],prior[i],'rgba('+color+','+(.09+.22*fade)+')',.6);
      }
      if(!r){
        const fill=new Path2D(ridge);
        fill.lineTo(...project(1,0,zero));fill.lineTo(...project(0,0,zero));fill.closePath();
        const gradient=g.createLinearGradient(0,h*.35,0,h*floor);
        gradient.addColorStop(0,'#ffc47180');gradient.addColorStop(1,'#ffae4210');
        g.fillStyle=gradient;g.fill(fill);
      }
      g.lineJoin='round';g.strokeStyle='rgba('+color+','+(r ? .17+.52*fade : 1)+')';
      g.lineWidth=unit*(r ? .7+.45*fade : 2);
      if(!r){g.shadowBlur=8*unit;g.shadowColor='#ffba5185';}
      g.stroke(ridge);g.shadowBlur=0;
      prior=verts;
    }
    g.font='500 '+Math.min(w*.035,12*unit)+'px monospace';g.textAlign='center';
    g.fillStyle='#bcc6c7';g.textBaseline='middle';
    ticks.forEach(f=>{
      const [x]=project(frequency(f),0,0);
      g.fillText((f>999?f/1000+'k':f)+(f===16000?' Hz':''),Math.min(w-25*unit,x),h*(1-margin*.35));
    });
  }
  return {meter,surface};
})();
