'use strict';
// Every live step needs a fresh input and verified prior readback. No queue,
// repeat timer, velocity extrapolation or angle-to-absolute-volume mapping.
window.X8Dial=function({$,ui,icon,visiblePanel}){
  // Require deliberate travel to start, reverse or resume. A held contact
  // can move at most one verified index per fresh, sustained movement.
  const degree=Math.PI/180, dragInterval=85, tapInterval=350, rest=550, maxRaises=8;
  let locked=false,drag=null,gate=0,session=null,wasSending=false,
      mount=null,problem='',pending=null,sentAt=0;
  const now=()=>performance.now();
  const visible=()=>document.body.dataset.screen==='dashboard'&&!document.hidden&&
    !$('dashboard').hidden&&!document.querySelector('main').inert&&
    (visiblePanel?visiblePanel():$('shade').hidden&&$('tools').hidden&&$('levelTool').hidden&&$('listeningHub').hidden);
  const route=v=>JSON.stringify([v.ip,v.state?.input,v.state?.output,v.state?.version,
    v.state?.soundStep,v.state?.dacGain,v.state?.dacVolumeDirect]);
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=200;
  const capped=()=>drag?.raises>=maxRaises;
  function cancelDrag(){
    if(!drag)return;
    delete mount.dataset.turn;
    delete mount.dataset.rim;
    $('dashboard').style.removeProperty('--preset-height');
    drag=null;
    ui.volumeGesture(false,session);
  }
  // A deliberate turn is the authorization. A user-selected lock survives
  // navigation. Lost contact cancels a gesture, never resumes it on a poll.
  function active(v){
    const age=Date.now()-v.checked;
    return v.demo||(!locked&&v.live&&!v.diagnostic?.running&&age>=0&&age<4500);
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
      if(drag)gate=now()+dragInterval;
      if(drag)drag.confirmed=v.state.volume+d;
      ui.demoStep(d);return;
    }
    sentAt=now();
    gate=sentAt+(drag?dragInterval:tapInterval);
    pending=v.state.volume+d;
    if(!ui.stepVolume(d)){pending=null;cancelDrag();}
    sync();
  }
  function toggle(e){
    const v=ui.view();
    if(!e.isTrusted||!visible()||session!==v||v.demo||v.volumeAction==='sending')return;
    if(!(can(v,1)||can(v,-1)))return;
    cancelDrag();
    locked=!locked;
    problem='';
    sync();
  }
  function movement(delta,sideways=0){
    if(!delta&&!sideways)return 0;
    const t=now(),dir=Math.sign(delta),v=ui.view();
    if(t-drag.lastMove>rest){
      drag.direction=0;
      drag.travel=drag.across=0;
    }
    drag.lastMove=t;
    const same=dir===drag.direction;
    const threshold=drag.linear?(same?16:28):
        Math.max((same?12:22)*degree,(same?10:18)/drag.lever);
    // Only carry a fraction of one detent while waiting. A long swipe
    // can't queue a burst. Fresh travel after the reply is still required.
    if(t<gate||v.volumeAction==='sending'){
      if(!same||!dir||capped()&&dir>0){
        drag.travel=drag.across=0;
      }else{
        drag.travel=dir*Math.min(threshold*.60,Math.max(0,dir*drag.travel)+Math.abs(delta));
        if(drag.linear)drag.across+=sideways;
      }
      return 0;
    }
    drag.travel+=delta;
    drag.across+=sideways;
    if(!dir||drag.travel*dir<=0)return 0;
    if((dir>0&&capped())||!can(v,dir)){
      drag.travel=drag.across=0;
      return 0;
    }
    if(Math.abs(drag.travel)<threshold)return 0;
    if(drag.linear&&Math.abs(drag.across)>=Math.abs(drag.travel)){
      drag.travel=drag.across=0;
      drag.direction=0;
      return 0;
    }
    drag.travel=drag.across=0;
    drag.direction=dir;
    return dir;
  }
  function linear(e){
    const dy=drag.y-e.clientY,dx=e.clientX-drag.x;
    drag.y=e.clientY;drag.x=e.clientX;
    return movement(dy,dx);
  }
  function track(angle){
    // Composite only the highlighted arc and the textured grip as the finger
    // moves. The cap retains its last angle, so a new touch never snaps it.
    drag.arc.style.transform='rotate('+(angle+Math.PI/2)+'rad)';
    drag.cap.style.setProperty('--grip',(drag.origin+drag.angle)+'rad');
  }
  function turn(e){
    const dx=e.clientX-drag.cx,dy=e.clientY-drag.cy;
    const distance=Math.hypot(dx,dy);
    if(distance<drag.radius*.3){cancelDrag();return 0;}
    drag.lever=Math.min(drag.radius,distance,drag.startRadius);
    const angle=Math.atan2(dy,dx),delta=angle-drag.start;
    // Unwrap the leftmost point, reject sudden jumps and track every finger
    // position even before the gesture has enough travel to request a step.
    const increment=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(increment)>Math.PI*.5){cancelDrag();return 0;}
    drag.start=angle;
    drag.angle+=increment;
    // Keep the arc from flipping direction on sub-degree finger tremor.
    if(Math.abs(drag.angle-drag.visual)>=.5*degree){
      drag.arc.classList.toggle('reverse',drag.angle<drag.visual);
      drag.visual=drag.angle;
      track(angle);
    }
    return movement(increment);
  }
  function touching(e){
    if(!drag||!e.isTrusted||!e.isPrimary||e.pointerId!==drag.id)return false;
    const v=ui.view();
    if(!visible()||session!==v||!active(v)||drag.path!==route(v)||drag.confirmed!==v.state?.volume){
      cancelDrag();sync();return false;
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
      drag={id:e.pointerId,confirmed:v.state.volume,x,y,cx,cy,radius,angle:0,travel:0,raises:0,start:Math.atan2(y-cy,x-cx),
        linear:Math.hypot(x-cx,y-cy)<radius*.5,startRadius:Math.hypot(x-cx,y-cy),
        direction:0,lastMove:now(),across:0,visual:0,path:route(v)};
      ui.volumeGesture(true,v);
      // An invalidated EQ preview may shrink during readback. Keep the knob
      // under the finger until the user lets go.
      const card=$('dashboard').querySelector('.presetCard');
      if(card&&!card.hidden)$('dashboard').style.setProperty('--preset-height',card.getBoundingClientRect().height+'px');
      if(!drag.linear){
        drag.arc=knob.querySelector('.dialMotion');
        drag.cap=knob.querySelector('.dialCap');
        drag.origin=parseFloat(drag.cap.style.getPropertyValue('--grip'))||0;
        track(drag.start);
        knob.dataset.rim='';knob.dataset.turn='';
      }
    };
    // Only fresh motion can advance either gesture. Acknowledgments, timers and
    // lifting the finger never send a trailing rotary adjustment.
    knob.onpointermove=e=>{
      if(!touching(e))return;
      const d=drag.linear?linear(e):turn(e);
      if(!drag){sync();return;}
      knob.dataset.turn=d===1?'up':d===-1?'down':'';
      if(d)step(d);
    };
    knob.onpointerup=e=>{
      if(!touching(e))return;
      cancelDrag();sync();
    };
    knob.onpointercancel=knob.onlostpointercapture=e=>{
      if(drag&&drag.id===e.pointerId){cancelDrag();sync();}
    };
  }
  function sync(){
    const v=ui.view(),knob=$('volumeDial');
    if(session!==v){
      cancelDrag();session=v;if(!locked)problem='';pending=null;wasSending=false;gate=0;
    }
    const sending=v.volumeAction==='sending';
    if(wasSending&&!sending){
      if(v.volumeAction||v.state?.volume!==pending){
        problem=v.volumeAction==='changed'?'X8 changed':'Check volume on X8';
        locked=true;cancelDrag();
      }else if(drag)drag.confirmed=pending;
      pending=null;
    }
    wasSending=sending;
    if(!knob||!v.state||!visible()){cancelDrag();return;}
    if(knob!==mount)bind(knob);
    if(drag&&(!active(v)||drag.path!==route(v)||drag.confirmed!==v.state.volume))cancelDrag();
    const on=active(v),up=can(v,1),down=can(v,-1),ready=on&&(up||down);
    const lock=$('volLock'),label=$('volState');
    $('volMinus').disabled=!on||!down;
    $('volPlus').disabled=!on||!up;
    knob.setAttribute('aria-disabled',String(!ready));
    knob.tabIndex=ready?0:-1;
    knob.setAttribute('aria-describedby','volHint');
    lock.hidden=v.demo;
    lock.disabled=sending||(!up&&!down);
    lock.setAttribute('aria-pressed',String(on));
    const next=on?'Lock volume':'Unlock X8 volume';
    if(lock.dataset.label!==next){
      lock.dataset.label=next;lock.innerHTML=icon(on?'speaker':'lock')+next;
    }
    const fixed=v.live&&v.state.output!==2&&v.state.dacVolumeDirect>0;
    if(fixed)lock.hidden=true;
    const hint=fixed?'Pre-out passthrough':sending&&now()-sentAt>350?'Checking volume…':capped()?'Lift to raise more':v.demo?'Turn to try':problem||
      (!v.live?'Last known state':on?'Turn or slide':
        (!up&&!down?'Waiting for X8':''));
    if(label.dataset.hint!==hint){label.textContent=hint;label.dataset.hint=hint;}
    label.classList.toggle('warn',!!problem);
  }
  // Cancel an in-progress action on interruption without imposing an
  // idle timeout. Manual locks and ambiguous writes require a fresh tap.
  document.addEventListener('pointerdown',e=>{
    if(drag&&e.pointerId!==drag.id){cancelDrag();sync();}
  },true);
  function blur(){cancelDrag();sync();}
  window.addEventListener('blur',blur);
  window.addEventListener('resize',cancelDrag);
  document.addEventListener('visibilitychange',blur);
  setInterval(()=>{if(drag||visible())sync();},500);
  return {sync,lock:blur};
};
