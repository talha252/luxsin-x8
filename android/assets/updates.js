'use strict';
// Native code owns the credential, network and package installer. This view only
// sends fixed actions and renders redacted fields, including untrusted release notes.
window.X8Updates=function({$,icon}){
  const host=$('updates'), native=window.AppUpdates;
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
    '<div class="feedVersions"><div><span>Installed</span><strong id="installed"></strong></div>'+
    '<div id="feedPublished"><span id="publishedLabel"></span><strong id="published"></strong></div></div>'+
    '<p class="small" id="manualPackage" hidden></p>'+
    '<p id="feedStatus"></p>'+
    '<div class="feedDate" id="feedSuccess" hidden><span>Last successful check</span><time></time></div>'+
    '<div class="feedDate" id="feedTime" hidden><span>Last attempt</span><time></time></div></div>'+
    '<div id="readyCard" class="panel pad" hidden><small>UPDATE READY</small><h2 id="releaseName"></h2>'+
    '<p id="releaseNotes"></p><details><summary>Verification details</summary><p id="releaseHash"></p></details>'+
    '<p id="installHint" class="small"></p><button class="primary" data-feed="install">'+window.X8Icons.svg('download')+' <span id="feedInstallLabel"></span></button></div>'+
    '<section id="feedSetup" class="panel pad" hidden><h3>Connect GitHub</h3>'+
    '<p>Use a fine-grained token for <strong>talha252/luxsin-x8</strong>. Select only this repository and give <strong>Contents</strong> read-only access.</p>'+
    '<button data-feed="github" class="updateLine">'+icon('lock')+'Create token on GitHub'+icon('next')+'</button>'+
    '<button data-feed="connect" class="primary">Connect on this phone</button>'+
    '<p class="small">Enter the token only in the Android dialog. Connecting enables automatic updates, including over mobile data.</p></section>'+
    '<section class="panel pad" id="feedConfig" hidden>'+
    '<div class="row"><h3 id="autoLabel">Automatic updates</h3><button id="feedAuto" role="switch" aria-labelledby="autoLabel" aria-checked="false">Off</button></div>'+
    '<p id="autoHint"></p><p id="jobHint" class="small" hidden>Daily background checks use unmetered networks.</p>'+
    '<button class="updateLine" data-feed="permission" hidden>'+icon('lock')+'Allow installs in Android'+icon('next')+'</button>'+
    '<button class="updateLine" data-feed="notifications" hidden>'+icon('bell')+'Allow quiet notifications'+icon('next')+'</button>'+
    '<button data-feed="check">'+window.X8Icons.svg('refresh')+' <span id="feedCheckLabel">Check now</span></button>'+
    '<div class="row feedLinks"><button data-feed="connect">Replace token</button><button data-feed="forget">Disconnect</button></div>'+
    '<details id="privateFeed"><summary>Private repository</summary><p>talha252/luxsin-x8 · main</p><button data-feed="github" class="updateLine">Create a new token'+icon('next')+'</button></details></section>'+
    '<p class="small feedScope">'+icon('lock')+'<span>Only X8 Monitor updates. X8 firmware and audio settings stay untouched.</span></p>'+
    '<h3 class="historyTitle">What’s new</h3><div class="panel pad history">'+
    '<strong>0.28.0 · AI EQ Assistant</strong><p>Review changes against your current curve, optionally ask ChatGPT and check Live EQ timing. Drafts stay with their output. Interrupted blind tests guide you back to the saved sound.</p>'+
    '<strong>0.27.0 · EQ Studio</strong><p>Edit presets and review AI suggestions in one place. Zoom in, adjust each band, save snapshots and compare by ear with blind A/B.</p>'+
    '<strong>0.26.0 · Audio rack</strong><p>Meter the room with your phone microphone. Find settings by icon and check for signed updates on launch.</p>'+
    '<strong>0.25.0 · Touch EQ</strong><p>Choose a band and swipe vertically for gain or sideways for frequency. Tap a value to fine-tune it. Open More for Q and preamp.</p>'+
    '<strong>0.24.1 · EQ tutorial</strong><p>Practice editing a band, checking headroom, comparing A and B and reviewing Apply offline. Open the book in the EQ editor or find EQ tutorial in Soundware. This update also fixes preview checks and cached update notes.</p>'+
    '<strong>0.24.0 · EQ editor</strong><p>Tap the curve in Overview to edit a copy of the selected preset. Compare the original and edited sound with live preview. Apply on X8 reuses a match or creates a new preset without overwriting the original.</p>'+
    '<strong>0.23.3 · X8 dB and profiles</strong><p>The dial and widget now show X8 dB. XLR shows the LYD 5 estimate and headphones show T5 gain. Adjust the speaker model in Listening level.</p>'+
    '<strong>0.23.2 · Home screen dial</strong><p>Add X8 Monitor from Android Widgets. Tap the dial for Overview, use the larger knob and tap a processing icon to switch it on or off. Green shows a confirmed setting.</p>'+
    '<strong>0.23.1 · Direct EQ</strong><p>Overview fits on one screen. Apply on X8 reuses a matching preset or creates a new one, then verifies the selection.</p>'+
    '<strong>0.23.0 · Processing and controls</strong><p>See live Processing on Overview. Open Controls for Bluetooth, the display, audio and Advanced settings. Activity → Device includes identity checks and file downloads.</p>'+
    '<strong>0.22.0 · Remember my X8</strong><p>Connect once to verify your X8. The app remembers its address and checks the same device on launch. Find X8 looks for local announcements when the IP changes.</p>'+
    '<strong>0.21.0 · Live EQ</strong><p>Open Live A/B in EQ or AI EQ. Compare your draft with the selected preset, edit the curve and save a new copy. Presets includes phone backups and recovery.</p>'+
    '<strong>0.20.0 · X8 controls</strong><p>Tap Controls above the dial for audio, input and lights. Review each change before applying it. AI EQ now compares your draft with the selected preset and your A/B choices.</p>'+
    '<strong>0.19.0 · Listening modes</strong><p>Switch saved presets in Overview → Modes. The dial waits until you lift to reload curves. See processing and dial timing in Activity → Audio.</p>'+
    '<strong>0.18.1 · Direct dial</strong><p>Turn the dial without unlocking each time. Mark your usual setting in Units or check the X8 display to estimate LYD 5 listening level.</p>'+
    '<strong>0.18.0 · Listening controls</strong><p>Start a 30-minute lock screen dial from Live. AI EQ opens Luxsin and checks your saved preset. Pin stereo meters to Overview from Visuals.</p>'+
    '<strong>0.17.3 · Volume and EQ</strong><p>Turn the rim or slide the center. Small movements are filtered and sustained motion changes volume faster. AI EQ marks the starting strength and explains the preamp.</p>'+
    '<strong>0.17.2 · Listening presets</strong><p>Preview Speech, Stadium or Music in AI EQ. Each has a separate tuning for the LYD 5 and T5.</p>'+
    '<strong>0.17.1 · Quiet updates</strong><p>Get one notice per new verified version. See the installed and published versions here.</p>'+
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
  function showDate(id,ms){
    const row=$(id),date=new Date(ms);
    row.hidden=!(Number.isFinite(ms)&&ms>0&&Number.isFinite(date.getTime()));
    if(!row.hidden)row.querySelector('time').textContent=date.toLocaleString(document.documentElement.lang||'en',{
      day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  }
  function paint(s){
    const publicFeed=!!s.publicPackage, manual=!!s.manualPackage, tr=document.documentElement.lang==='tr';
    const available=!!s.version&&!manual, linked=available&&!!s.configured;
    $('feedPublished').hidden=manual;
    $('manualPackage').hidden=!manual&&!publicFeed;
    put('manualPackage',s.publicPackage||s.manualPackage||'');
    const error=publicFeed&&s.result==='access'?'GitHub release unavailable. Try again later.':errors[s.result]||'';
    const needsPermission=linked&&!publicFeed&&s.auto&&!s.allowed;
    // A failed check can leave a previously downloaded file on disk. Only the
    // current verified version or its pending installer retry is actionable.
    const retry=s.result==='cancelled'||s.result==='installer';
    const known=linked&&!!s.published&&s.success>0;
    const ready=known&&!s.installing&&!!s.ready&&s.published===s.ready&&(s.result==='ready'||retry);
    const stale=known&&(!!error&&!retry&&s.result!=='older'||!!s.busy&&!s.installing);
    put('installed','v'+(s.version||'0.28.0'));
    put('publishedLabel',stale?'Last known on GitHub':'On GitHub');
    put('published',known?'v'+s.published:'—');
    $('published').classList.toggle('historyValue',!!stale);
    showDate('feedSuccess',known?s.success:0);
    showDate('feedTime',!known||stale?s.checked:0);
    put('feedTag',manual?(tr?'Elle güncelleme':'Manual updates'):!available?'Preview':s.installing?'Installing…':s.busy?'Checking…':error?'Review':
      ready?'Verified':needsPermission?'Finish setup':s.auto?'Automatic':linked?'Paused':'Set up');
    $('feedTag').classList.toggle('ok',!error&&!s.busy&&(ready||(s.auto&&!needsPermission)));
    $('feedStatus').classList.toggle('warning',!!error&&!s.busy);
    put('feedStatus',manual?(tr?'Bu uygulama ayrı kurulur. Otomatik güncelleme kullanılamaz.':
      'This app installs separately. Automatic updates are unavailable.'):
      !available?'Open X8 Monitor on Android to manage updates.':
      s.installing?'Android is installing the verified update. It may ask for confirmation.':
      s.busy?(publicFeed?'Verifying the GitHub release…':'Checking the private release and verifying files…'):error||
      (ready?'A verified app update is ready.':!linked?'Set up automatic app updates.':
      known&&s.result==='current'&&s.published===s.version?'You have the latest release.':'Ready to check for updates.'));
    $('feedSetup').hidden=!available||linked||publicFeed;
    host.querySelector('.feedLinks').hidden=publicFeed;
    $('privateFeed').hidden=publicFeed;
    put('autoLabel',publicFeed?'Check on launch':'Automatic updates');
    $('feedConfig').hidden=!linked;
    $('feedAuto').setAttribute('aria-checked',String(!!s.auto));
    put('feedAuto',s.auto?'On':'Off');
    $('feedAuto').onclick=()=>action(s.auto?'pause':'resume');
    put('autoHint',publicFeed&&s.auto?'Checks when the app opens. Downloads verified updates over Wi-Fi or mobile data. Tap to install.':
      s.auto?'Checks on every launch and every 15 minutes while open, including on mobile data. One notice per new verified version. Android may ask before installing.':
      'Automatic updates are paused. Check now uses your current connection.');
    $('jobHint').hidden=publicFeed||!s.auto||!s.scheduled;
    host.querySelector('[data-feed=permission]').hidden=publicFeed||!linked||!!s.allowed||ready;
    host.querySelector('[data-feed=notifications]').hidden=publicFeed||!linked||!s.auto||s.notifications===1;
    put('feedCheckLabel',error&&!retry?'Retry':'Check now');
    $('readyCard').hidden=!ready;
    if(ready){
      put('releaseName','X8 Monitor '+s.ready);
      put('releaseNotes',s.notes);
      put('releaseHash','Same package and signing certificate · '+Math.ceil(s.size/1024)+' KiB · SHA-256 '+s.sha);
      put('installHint',s.allowed?(publicFeed?'Confirm installation in Android.':'Android may ask for confirmation.'):
        'Allow installs from X8 Monitor, then return to continue.');
      put('feedInstallLabel',s.allowed?'Install update':'Open Android settings');
    }
    for(const button of host.querySelectorAll('button'))button.disabled=!!s.busy||!available;
  }
  function refresh(){
    clearTimeout(timer);
    if(document.hidden||$('tools').hidden||host.hidden)return;
    let raw='{}', s={};
    try { if(native){raw=native.state();s=JSON.parse(raw);} } catch(e){raw='{}';}
    const key=document.documentElement.lang+raw;
    if(key!==last){paint(s);last=key;}
    if(native&&!s.manualPackage)timer=setTimeout(refresh,s.busy?650:1300);
  }
  for(const button of host.querySelectorAll('[data-feed]'))button.onclick=()=>action(button.dataset.feed);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('focus',refresh);
  refresh();
  return {refresh};
};
