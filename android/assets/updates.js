'use strict';
// Native code owns the credential, network and package installer. This view only
// sends fixed actions and renders redacted fields, including untrusted release notes.
window.X8Updates=function({$,icon,show}){
  const host=$('updates'), native=window.AppUpdates, banner=$('newBuild');
  const errors={
    network:'Couldn’t reach GitHub. Check the internet connection and try again.',
    access:'GitHub denied access or the release was missing. Check token expiry and repository access.',
    invalid:'The release failed verification. Check again before installing.',
    key:'The phone could not open its secure storage. Reconnect with a new token.',
    storage:'Couldn’t save the update. Check available storage.',
    failed:'Update check failed. Check again or reconnect.',
    installer:'Android couldn’t finish installing. Check permissions and try again.',
    cancelled:'Installation cancelled. You can retry below.',
    older:'The feed has an older release. Your installed app stays in place.'
  };
  host.innerHTML=
    '<div class="panel pad releaseHero"><div class="row"><small>X8 MONITOR</small><span class="chip" id="feedTag"></span></div>'+
    '<h1 id="installed"></h1><p id="feedStatus" role="status"></p><p id="feedTime" class="small"></p></div>'+
    '<div id="readyCard" class="panel pad" hidden><small>UPDATE READY</small><h2 id="releaseName"></h2>'+
    '<p id="releaseNotes"></p><details><summary>Verification details</summary><p id="releaseHash"></p></details>'+
    '<p id="installHint" class="small"></p><button class="primary" data-feed="install"></button></div>'+
    '<section id="feedSetup" class="panel pad"><h3>Connect GitHub</h3>'+
    '<p>Use a fine-grained token for <strong>talha252/luxsin-x8</strong>. Select only this repository and give <strong>Contents</strong> read-only access.</p>'+
    '<button data-feed="github" class="updateLine">'+icon('lock')+'Create token on GitHub'+icon('next')+'</button>'+
    '<button data-feed="connect" class="primary">Connect on this phone</button>'+
    '<p class="small">Enter the token only in the Android dialog. Connecting enables automatic updates, including over mobile data.</p></section>'+
    '<section class="panel pad" id="feedConfig" hidden>'+
    '<div class="row"><h3 id="autoLabel">Automatic updates</h3><button id="feedAuto" role="switch" aria-labelledby="autoLabel" aria-checked="false">Off</button></div>'+
    '<p id="autoHint"></p><p id="jobHint" class="small" hidden>Daily background checks use unmetered networks.</p>'+
    '<button class="updateLine" data-feed="permission" hidden>'+icon('lock')+'Allow installs in Android'+icon('next')+'</button>'+
    '<button class="primary" data-feed="check">Check now</button>'+
    '<div class="row feedLinks"><button data-feed="connect">Replace token</button><button data-feed="forget">Disconnect</button></div>'+
    '<details><summary>Private repository</summary><p>talha252/luxsin-x8 · main</p><button data-feed="github" class="updateLine">Create a new token'+icon('next')+'</button></details></section>'+
    '<p class="small feedScope">'+icon('lock')+'<span>Only X8 Monitor updates. X8 firmware and audio settings stay untouched.</span></p>'+
    '<h3 class="historyTitle">What’s new</h3><div class="panel pad history">'+
    '<strong>0.17.0 · Volume dial</strong><p>Keep turning to change volume as the X8 confirms each step. Tap Units to switch between estimated SPL, percentage and X8 index.</p>'+
    '<strong>0.16.0 · Visualizer</strong><p>Turn the textured dial with smooth visual feedback. Explore the 3D spectrum, EQ curves and twin VU meters.</p>'+
    '<strong>0.15.0 · Startup updates</strong><p>Each launch checks for approved builds. Android may ask for confirmation before installing.</p>'+
    '<strong>0.14.0 · Volume knob</strong><p>Unlock the knob to adjust X8 volume one step at a time. Try it in the demo first.</p>'+
    '<strong>0.13.0 · Listening level</strong><p>Estimate LYD 5 or T5 sound levels. Analyze a local music file or use a reading at your seat.</p>'+
    '<strong>0.12.0 · PEQ and LYD 5</strong><p>Enable the selected X8 preset with one tap and check the result. Explore the LYD 5 rear panel.</p>'+
    '<strong>0.11.0 · EQ library</strong><p>Save named versions and notes, compare two curves, import room measurements and resume A/B listening.</p>'+
    '<strong>0.10.0 · Soundware</strong><p>Open LYD 5 and T5 specifications offline, compare profiles and get verified app updates.</p>'+
    '<strong>0.9.0 · Overview</strong><p>Signal routing, on-demand EQ preview and clearer connection status.</p>'+
    '<strong>0.8.0 · AI EQ</strong><p>Design drafts with ChatGPT, MCP or the on-device model.</p></div>';
  const put=(id,value)=>{$(id).textContent=value;};
  let last=null, timer=0;
  function action(name){
    if(!native)return;
    try{native.action(name);}catch(e){put('feedStatus','Android update service unavailable.');}
    setTimeout(refresh,150);
  }
  function paint(s){
    const available=!!s.version, linked=!!s.configured, ready=!!s.ready&&!s.installing;
    const error=errors[s.result]||'', needsPermission=linked&&s.auto&&!s.allowed;
    put('installed','v'+(s.version||'0.17.0'));
    put('feedTag',!available?'Preview':s.installing?'Installing…':s.busy?'Checking…':error?'Review':
      ready?'Verified':needsPermission?'Finish setup':s.auto?'Automatic':linked?'Paused':'Set up');
    $('feedTag').classList.toggle('ok',!error&&!s.busy&&(ready||(s.auto&&!needsPermission)));
    $('feedStatus').classList.toggle('warning',!!error&&!s.busy);
    put('feedStatus',!available?'Open X8 Monitor on Android to manage updates.':
      s.installing?'Android is installing the verified update. It may ask for confirmation.':
      s.busy?'Checking the private release and verifying files…':error||
      (ready?'A verified app update is ready.':!linked?'Set up automatic app updates.':
      s.result==='current'?'You have the latest release.':'Ready to check for updates.'));
    put('feedTime',s.checked?'Last check · '+new Date(s.checked).toLocaleString([],{
      day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'');
    $('feedSetup').hidden=!available||linked;
    $('feedConfig').hidden=!linked;
    $('feedAuto').setAttribute('aria-checked',String(!!s.auto));
    put('feedAuto',s.auto?'On':'Off');
    $('feedAuto').onclick=()=>action(s.auto?'pause':'resume');
    put('autoHint',s.auto?'Checks on every launch, including on mobile data. Installs verified updates when Android allows.':
      'Automatic updates are paused. Check now uses your current connection.');
    $('jobHint').hidden=!s.auto||!s.scheduled;
    host.querySelector('[data-feed=permission]').hidden=!linked||!!s.allowed||!!s.ready;
    $('readyCard').hidden=banner.hidden=!ready;
    $('more').classList.toggle('waiting',ready);
    if(ready){
      banner.querySelector('span').textContent='App update · v'+s.ready+' ready';
      put('releaseName','X8 Monitor '+s.ready);
      put('releaseNotes',s.notes);
      put('releaseHash','Same package and signing certificate · '+Math.ceil(s.size/1024)+' KiB · SHA-256 '+s.sha);
      put('installHint',s.allowed?'Android may ask for confirmation.':
        'Allow installs from X8 Monitor, then return to continue.');
      host.querySelector('[data-feed=install]').textContent=s.allowed?'Install update':'Open Android settings';
    }
    for(const button of host.querySelectorAll('button'))button.disabled=!!s.busy||!available;
  }
  function refresh(){
    clearTimeout(timer);
    let raw='{}', s={};
    try { if(native){raw=native.state();s=JSON.parse(raw);} } catch(e){raw='{}';}
    if(raw!==last){paint(s);last=raw;}
    if(native&&!document.hidden){
      const visible=!$('tools').hidden&&!host.hidden;
      timer=setTimeout(refresh,s.busy?650:visible?1300:30000);
    }
  }
  banner.onclick=show;
  for(const button of host.querySelectorAll('[data-feed]'))button.onclick=()=>action(button.dataset.feed);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  refresh();
  return {refresh};
};
