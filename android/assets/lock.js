'use strict';
// This page has no address, app settings, EQ bridge, clipboard or audio capture.
// Share the regular polling and verified +/-1 gesture logic through an opaque route.
(function(){
  const $=id=>document.getElementById(id),ui=window.Monitor,api=window.LockDial;
  const icon=id=>'<svg class="i" aria-hidden="true"><use href="#'+id+'"/></svg>';
  const tr=api?.turkish()===true;
  window.X8Locale.start(tr?'tr':'en');
  const display=window.X8Overview({$,icon,actions:{units:true}});
  const names=['USB','USB-C','Coaxial','Optical','Bluetooth','I²S'];
  const routes=['XLR','RCA','Headphones','XLR + RCA'];
  const digits=n=>String(n).padStart(2,'0');
  const date=new Intl.DateTimeFormat(tr?'tr-TR':'en-GB',{weekday:'long',day:'numeric',month:'long'});
  let resumed=false,ended=false,seconds=0,failed=false,active=false;
  const visiblePanel=()=>active&&!ended&&resumed&&!document.hidden&&seconds>0;
  $('volHint').insertAdjacentHTML('beforebegin',display.gauge());
  const dial=window.X8Dial({$,ui,icon,visiblePanel});
  const knob=$('volumeDial'),face=knob.querySelector('.dialFace');
  const lifecycle=window.x8Lifecycle;
  lifecycle(false);
  window.X8={
    saveAddress:key=>visiblePanel()&&key==='current',
    read(key,kind,id){
      if(!visiblePanel()||key!=='current'||(kind!=='counter'&&kind!=='state'))throw Error('inactive');
      api.read(kind,id);
    },
    stepVolume(key,id,expected){
      if(!visiblePanel()||key!=='current')throw Error('inactive');
      api.stepVolume(id,expected);
    },
    stop(){api?.stop();}
  };
  function render(v,kind){
    if(kind==='error')failed=true;
    if(kind==='state')failed=false;
    const a=v.state;
    const step=a?.volume;
    const valid=visiblePanel()&&v.live&&Number.isInteger(step)&&step>=0&&step<=200&&
      !!names[a.input]&&!!routes[a.output]&&Date.now()>=v.checked&&Date.now()-v.checked<4500;
    const value=valid?(tr?'%'+String(step/2).replace('.',','):String(step/2)+'%'):'—';
    $('remote').classList.toggle('live',valid);
    $('remoteState').textContent=ended?'Session ended':valid?'Live':failed?'Offline':'Connecting';
    $('source').textContent=valid?names[a.input]:'—';
    $('output').textContent=valid?routes[a.output]:'—';
    $('remoteProblem').hidden=!failed||ended;
    $('remoteProblem').textContent=failed?(v.connected?'Check the connection on your X8.':'Return to X8 Monitor to reconnect.'):'';
    display.paintGauge(valid?step:null,!valid);
    face.querySelector('small').textContent=tr?'SES':'VOLUME';
    face.querySelector('strong').textContent=value;
    face.querySelector('span').textContent=tr?'X8 ayarı':'X8 setting';
    face.dataset.length=String(value.length);
    knob.setAttribute('aria-valuetext',valid?value:tr?'Bilinmiyor':'Unknown');
    dial.sync();
    if(!valid){
      for(const id of ['volMinus','volPlus','volLock'])$(id).disabled=true;
      $('volLock').hidden=true;
      $('volLock').setAttribute('aria-pressed','false');
      knob.setAttribute('aria-disabled','true');
      knob.tabIndex=-1;
      $('volState').textContent='';
      delete $('volState').dataset.hint;
    }
  }
  window.onMonitorChange=render;
  function suspend(){
    active=false;failed=false;
    lifecycle(false);ui.stop();dial.lock();
    render(ui.view(),'pause');
  }
  function end(){
    if(ended)return;
    ended=true;resumed=false;seconds=0;
    $('remaining').textContent='—';
    suspend();
    api?.close();
  }
  function time(){
    if(!resumed||document.hidden||ended)return;
    seconds=api?.remainingSeconds()||0;
    if(!Number.isInteger(seconds)||seconds<1||seconds>1800){end();return;}
    const now=new Date();
    $('clock').textContent=digits(now.getHours())+':'+digits(now.getMinutes());
    $('today').textContent=date.format(now);
    $('remaining').textContent=Math.floor(seconds/60)+':'+digits(seconds%60);
    if(active)render(ui.view(),'clock');
  }
  function update(){
    if(ended)return;
    if(!resumed||document.hidden){suspend();return;}
    time();
    if(ended||active)return;
    active=true;
    lifecycle(true);
    ui.connect('current',false);
  }
  window.x8Lifecycle=on=>{resumed=on===true;update();};
  $('end').onclick=e=>{if(e.isTrusted)end();};
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pagehide',suspend);
  setInterval(time,1000);
  render(ui.view(),'start');
})();
