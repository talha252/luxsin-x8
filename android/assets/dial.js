'use strict';
// Only the gesture that ends on this dashboard may request a single step.
// Never enqueue another step while the actual hardware index is being checked.
window.X8Dial=function({$,ui,icon}){
  let armed=null,drag=null,until=0,gate=0,session=null,wasSending=false,
      mount=null,problem='',pending=null,baseIndex=null;
  const now=()=>performance.now();
  const visible=()=>document.body.dataset.screen==='dashboard'&&!document.hidden&&
    !$('dashboard').hidden&&!document.querySelector('main').inert&&$('shade').hidden&&
    $('tools').hidden&&$('levelTool').hidden&&$('listeningHub').hidden;
  const route=v=>JSON.stringify([v.ip,v.state?.input,v.state?.output,v.state?.version,
    v.state?.dacGain,v.state?.dacVolumeDirect]);
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=200;
  function cancelDrag(){
    if(mount)delete mount.dataset.turn;
    drag=null;
  }
  function release(){
    armed=null;until=0;baseIndex=null;cancelDrag();
  }
  function active(v){
    const age=Date.now()-v.checked;
    return v.demo||(armed!==null&&armed===route(v)&&now()<until&&v.live&&
      v.state.volume===baseIndex&&age>=0&&age<4500);
  }
  function can(v,d){
    return valid(v.state?.volume)&&valid(v.state.volume+d)&&(v.demo||ui.canStepVolume(d));
  }
  function step(d){
    const v=ui.view();
    if(!visible()||session!==v||!active(v)||!can(v,d)||now()<gate)return;
    if(v.demo){ui.demoStep(d);return;}
    if(armed!==route(v))return;
    gate=now()+300;until=now()+20000;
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
  function turn(e){
    if(!drag||!e.isTrusted||drag.id!==e.pointerId)return 0;
    // Follow the perimeter clockwise, or use a vertical stroke through the centre.
    const dx=e.clientX-drag.cx,dy=e.clientY-drag.cy;
    if(drag.linear){
      const delta=drag.y-e.clientY;
      return Math.abs(delta)>=16&&Math.abs(delta)>Math.abs(drag.x-e.clientX)?Math.sign(delta):0;
    }
    if(Math.hypot(dx,dy)<drag.radius*.3){cancelDrag();return 0;}
    const angle=Math.atan2(dy,dx),delta=angle-drag.start;
    const increment=Math.atan2(Math.sin(delta),Math.cos(delta));
    if(Math.abs(increment)>Math.PI*.66){cancelDrag();return 0;}
    drag.angle+=increment;drag.start=angle;
    return Math.abs(drag.angle)>.23?Math.sign(drag.angle):0;
  }
  function bind(knob){
    cancelDrag();mount=knob;
    $('volLock').onclick=toggle;
    for(const [id,d] of [['volMinus',-1],['volPlus',1]]){
      const button=$(id);
      button.onclick=e=>{if(e.isTrusted)step(d);};
      button.onkeydown=e=>{if(e.repeat)e.preventDefault();};
    }
    knob.onkeydown=e=>{
      const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];
      if(d===1||d===-1){
        e.preventDefault();
        if(e.isTrusted&&!e.repeat)step(d);
      }
    };
    knob.onpointerdown=e=>{
      const v=ui.view();
      if(!e.isTrusted||!e.isPrimary||e.button!==0||!visible()||!active(v)||
        (!can(v,1)&&!can(v,-1))||now()<gate)return;
      const r=knob.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
      const x=e.clientX,y=e.clientY,radius=r.width/2;
      knob.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x,y,cx,cy,radius,angle:0,start:Math.atan2(y-cy,x-cx),
        linear:Math.hypot(x-cx,y-cy)<radius*.5,index:v.state.volume,path:route(v)};
    };
    knob.onpointermove=e=>{
      const d=turn(e);
      if(drag)knob.dataset.turn=d===1?'up':d===-1?'down':'';
    };
    knob.onpointerup=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const v=ui.view(),d=turn(e),same=drag&&drag.index===v.state?.volume&&drag.path===route(v);
      cancelDrag();
      if(same&&d)step(d);
    };
    knob.onpointercancel=knob.onlostpointercapture=cancelDrag;
  }
  function sync(){
    const v=ui.view(),knob=$('volumeDial');
    if(session!==v){
      release();session=v;problem='';pending=null;wasSending=false;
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
    const hint=v.demo?'Turn to try':sending?'Checking volume…':problem||
      (!v.live?'Last known state':on?'':(!up&&!down?'Waiting for X8':''));
    if(label.dataset.hint!==hint){label.textContent=hint;label.dataset.hint=hint;}
    label.classList.toggle('warn',!!problem);
  }
  // Lock on navigation, secondary sheets, or loss of foreground. A second
  // finger invalidates a pending turn. No programmatic clicks drive hardware.
  document.addEventListener('pointerdown',e=>{if(!e.isPrimary)cancelDrag();},true);
  document.addEventListener('click',e=>{
    if(armed&&!e.target.closest('.instrument')){release();sync();}
  },true);
  function blur(){release();sync();}
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',blur);
  setInterval(()=>{if(armed||visible())sync();},500);
  return {sync,lock:blur};
};
