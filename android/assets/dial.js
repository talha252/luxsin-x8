'use strict';
// Every live step needs a fresh input and verified prior readback. No queue,
// repeat timer, velocity extrapolation or angle-to-absolute-volume mapping.
window.X8Dial=function({$,ui,icon}){
  const detent=Math.PI/12, interval=350, maxRaises=8;
  let armed=null,drag=null,until=0,gate=0,session=null,wasSending=false,
      mount=null,problem='',pending=null,baseIndex=null;
  const now=()=>performance.now();
  const visible=()=>document.body.dataset.screen==='dashboard'&&!document.hidden&&
    !$('dashboard').hidden&&!document.querySelector('main').inert&&$('shade').hidden&&
    $('tools').hidden&&$('levelTool').hidden&&$('listeningHub').hidden;
  const route=v=>JSON.stringify([v.ip,v.state?.input,v.state?.output,v.state?.version,
    v.state?.dacGain,v.state?.dacVolumeDirect]);
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=200;
  const capped=()=>drag?.raises>=maxRaises;
  function cancelDrag(){
    if(!drag)return;
    delete mount.dataset.turn;
    delete mount.dataset.rim;
    $('dashboard').style.removeProperty('--preset-height');
    drag=null;
  }
  function release(){
    armed=null;until=0;baseIndex=null;cancelDrag();
  }
  function active(v){
    const age=Date.now()-v.checked;
    return v.demo||(armed!==null&&armed===route(v)&&now()<until&&v.live&&
      v.state?.volume===baseIndex&&age>=0&&age<4500);
  }
  function can(v,d){
    return valid(v.state?.volume)&&valid(v.state.volume+d)&&(v.demo||ui.canStepVolume(d));
  }
  function step(d){
    const v=ui.view();
    if(!visible()||session!==v||!active(v)||!can(v,d)||now()<gate)return;
    if(drag&&d>0){
      if(capped())return;
      drag.raises++;
    }
    if(v.demo){
      if(drag)gate=now()+interval;
      ui.demoStep(d);return;
    }
    if(armed!==route(v))return;
    gate=now()+interval;until=now()+20000;
    pending=v.state.volume+d;
    if(!ui.stepVolume(d)){pending=null;release();}
    sync();
  }
  function toggle(e){
    const v=ui.view();
    if(!e.isTrusted||!visible()||session!==v||v.demo||v.volumeAction==='sending')return;
    if(armed!==null)release();
    else if(can(v,1)||can(v,-1)){
      armed=route(v);baseIndex=v.state.volume;until=now()+20000;problem='';
    }
    sync();
  }
  function linear(e){
    const delta=drag.y-e.clientY;
    return Math.abs(delta)>=16&&Math.abs(delta)>Math.abs(drag.x-e.clientX)?Math.sign(delta):0;
  }
  function track(angle){
    // Composite only the highlighted arc and the textured grip as the finger
    // moves. The cap retains its last angle, so a new touch never snaps it.
    drag.arc.style.transform='rotate('+(angle+Math.PI/2)+'rad)';
    drag.cap.style.setProperty('--grip',(drag.origin+drag.angle)+'rad');
  }
  function turn(e){
    const dx=e.clientX-drag.cx,dy=e.clientY-drag.cy;
    if(Math.hypot(dx,dy)<drag.radius*.3){cancelDrag();return 0;}
    const angle=Math.atan2(dy,dx),delta=angle-drag.start;
    // Unwrap the leftmost point, reject sudden jumps and track every finger
    // position even before the gesture has enough travel to request a step.
    const increment=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(increment)>Math.PI*.5){cancelDrag();return 0;}
    drag.start=angle;
    drag.angle+=increment;
    track(angle);
    if(!increment)return 0;
    const d=Math.sign(increment);
    drag.arc.classList.toggle('reverse',d<0);
    // Keep tracking the finger through a busy interval, but never bank travel
    // for a later request. A reversal starts a fresh detent in that direction.
    if(now()<gate||(d>0&&capped())||!can(ui.view(),d)){
      drag.travel=0;return 0;
    }
    if(drag.travel*d<0)drag.travel=0;
    drag.travel+=increment;
    if(Math.abs(drag.travel)<detent)return 0;
    drag.travel=0;
    return d;
  }
  function touching(e){
    if(!drag||!e.isTrusted||!e.isPrimary||e.pointerId!==drag.id)return false;
    const v=ui.view();
    if(!visible()||session!==v||!active(v)||v.diagnostic?.running||drag.path!==route(v)){
      release();sync();return false;
    }
    return true;
  }
  function bind(knob){
    cancelDrag();mount=knob;
    $('volLock').onclick=toggle;
    for(const [id,d] of [['volMinus',-1],['volPlus',1]]){
      const button=$(id);
      button.onclick=e=>{if(e.isTrusted&&!drag)step(d);};
      button.onkeydown=e=>{if(e.repeat)e.preventDefault();};
    }
    knob.onkeydown=e=>{
      const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
      if(d===1||d===-1){
        e.preventDefault();
        if(e.isTrusted&&!e.repeat&&!drag)step(d);
      }
    };
    knob.onpointerdown=e=>{
      const v=ui.view();
      if(!e.isTrusted||!e.isPrimary||e.button!==0||!visible()||!active(v)||
        (!can(v,1)&&!can(v,-1)))return;
      const r=knob.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
      const x=e.clientX,y=e.clientY,radius=r.width/2;
      knob.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x,y,cx,cy,radius,angle:0,travel:0,raises:0,start:Math.atan2(y-cy,x-cx),
        linear:Math.hypot(x-cx,y-cy)<radius*.5,index:v.state.volume,path:route(v)};
      // An invalidated EQ preview may shrink during readback. Keep the knob
      // under the finger until the user lets go.
      const height=$('dashboard').querySelector('.presetCard').getBoundingClientRect().height;
      $('dashboard').style.setProperty('--preset-height',height+'px');
      if(!drag.linear){
        drag.arc=knob.querySelector('.dialMotion');
        drag.cap=knob.querySelector('.dialCap');
        drag.origin=parseFloat(drag.cap.style.getPropertyValue('--grip'))||0;
        track(drag.start);
        knob.dataset.rim='';knob.dataset.turn='';
      }
    };
    // Only fresh motion can advance a rim turn. Acknowledgments, timers and
    // lifting the finger never send a trailing rotary adjustment.
    knob.onpointermove=e=>{
      if(!touching(e))return;
      const d=drag.linear?linear(e):turn(e);
      if(!drag){sync();return;}
      knob.dataset.turn=d===1?'up':d===-1?'down':'';
      if(d&&!drag.linear)step(d);
    };
    knob.onpointerup=e=>{
      if(!touching(e))return;
      const d=drag.linear&&drag.index===ui.view().state?.volume?linear(e):0;
      cancelDrag();
      if(d)step(d);
      sync();
    };
    knob.onpointercancel=knob.onlostpointercapture=e=>{
      if(drag&&drag.id===e.pointerId){cancelDrag();sync();}
    };
  }
  function sync(){
    const v=ui.view(),knob=$('volumeDial');
    if(session!==v){
      release();session=v;problem='';pending=null;wasSending=false;gate=0;
    }
    const sending=v.volumeAction==='sending';
    if(wasSending&&!sending){
      if(v.volumeAction||v.state?.volume!==pending){
        problem=v.volumeAction==='changed'?'X8 changed':'Check volume on X8';
        release();
      }else if(armed!==null)baseIndex=pending;
      pending=null;
    }
    wasSending=sending;
    if(!knob||!v.state||!visible()){release();return;}
    if(knob!==mount)bind(knob);
    if(!active(v)||v.diagnostic?.running)release();
    const on=active(v),up=can(v,1),down=can(v,-1),ready=on&&(up||down);
    const lock=$('volLock'),label=$('volState');
    $('volMinus').disabled=!on||!down;
    $('volPlus').disabled=!on||!up;
    knob.setAttribute('aria-disabled',String(!ready));
    knob.tabIndex=ready?0:-1;
    knob.setAttribute('aria-describedby','volHint');
    lock.hidden=v.demo||sending;
    lock.disabled=!on&&!up&&!down;
    lock.setAttribute('aria-pressed',String(on));
    const next=on?'Lock volume':'Unlock X8 volume';
    if(lock.dataset.label!==next){
      lock.dataset.label=next;lock.innerHTML=icon(on?'speaker':'lock')+next;
    }
    const hint=sending?'Checking volume…':capped()?'Lift to raise more':v.demo?'Turn to try':problem||
      (!v.live?'Last known state':on?'Turn the rim':
        (!up&&!down?'Waiting for X8':''));
    if(label.dataset.hint!==hint){label.textContent=hint;label.dataset.hint=hint;}
    label.classList.toggle('warn',!!problem);
  }
  // Lock on navigation, secondary sheets, or loss of foreground. A second
  // finger invalidates a pending turn. No programmatic clicks drive hardware.
  document.addEventListener('pointerdown',e=>{
    if(drag&&e.pointerId!==drag.id){release();sync();}
  },true);
  document.addEventListener('click',e=>{
    if(armed&&!e.target.closest('.instrument')){release();sync();}
  },true);
  function blur(){release();sync();}
  window.addEventListener('blur',blur);
  window.addEventListener('resize',cancelDrag);
  document.addEventListener('visibilitychange',blur);
  setInterval(()=>{if(armed||visible())sync();},500);
  return {sync,lock:blur};
};
