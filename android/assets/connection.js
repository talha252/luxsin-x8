'use strict';
// The dashboard only sees verified addresses and a match flag. Android owns
// the private device identity, the saved address and all network requests.
window.X8Connection=function({$,ui,esc,icon}){
  const api=window.X8,host=$('host'),find=$('findX8'),automatic=$('autoConnect');
  const enabled=typeof api?.savedLink==='function'&&typeof api?.connectAddress==='function';
  const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
  const panel=document.createElement('dialog');
  panel.id='linkDialog';panel.setAttribute('translate','no');panel.setAttribute('aria-labelledby','linkHeading');
  document.body.append(panel);
  let serial=0,lookup=null,timer,once=false,pending=false,suspended=false,following=false;
  const parse=value=>{
    // Accept the address copied from Mobile Control, never navigate to a URL.
    const m=String(value).trim().match(/^(?:http:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::80)?\/?$/i);
    if(!m)return '';
    const a=m[1].split('.').map(Number);
    if(a.join('.')!==m[1]||a.some(n=>n>255)||!a[3]||a[3]===255)return '';
    return a[0]===10||a[0]===192&&a[1]===168||a[0]===172&&a[1]>=16&&a[1]<=31?m[1]:'';
  };
  const saved=()=>{
    try{
      if(enabled){
        const v=JSON.parse(api.savedLink());
        return {ip:parse(v.ip),paired:v.paired===true,verified:v.verified===true,auto:v.auto===true};
      }
      return {ip:api?.getAddress?.()||''};
    }catch(_){return {ip:''};}
  };
  const available=()=>!suspended&&!document.hidden&&!$('welcome').hidden&&$('tools').hidden&&
    $('listeningHub').hidden&&$('visualizer').hidden&&$('levelTool').hidden&&!ui.view().connected;
  function row(refill=false){
    const v=saved();
    if(refill)host.value=v.ip;
    automatic.checked=!!v.auto;
    $('autoRow').hidden=!v.paired;
    $('remembered').hidden=!v.verified||!v.ip||parse(host.value)===v.ip;
    if(enabled)$('welcome').querySelector('[for=host]').textContent=v.paired?'Saved X8':
      v.verified?'Verified address':v.ip?'Last address':'Device IP address';
  }
  function stop(){
    if(lookup){
      lookup=null;clearTimeout(timer);
      try{api.stop();}catch(_){}
    }
    if(panel.open)panel.close();
    panel.replaceChildren();
    following=false;
  }
  function back(){
    if(!panel.open)return false;
    stop();return true;
  }
  panel.oncancel=e=>{e.preventDefault();stop();};
  function show(title,content){
    panel.innerHTML='<div class="linkTop">'+icon('wifi')+'<h2 id="linkHeading">'+esc(title)+'</h2></div>'+content;
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
  }
  function button(el,fn){
    el.onclick=e=>{if(e.isTrusted&&el.isConnected&&!el.disabled)fn();};
  }
  function connect(address,mode){
    if(!available())return;
    once=true;
    const ip=enabled?parse(address):address.trim();
    if(enabled&&!ip){
      $('error').textContent=t('Enter the private IP or paste the X8’s local HTTP address.',
        'X8’in yerel IP adresini yaz veya HTTP adresini yapıştır.');
      return;
    }
    host.value=ip;host.blur();
    ui.connect(ip,false,mode);
  }
  function review(ip){
    const old=saved();
    show(t('Use a different X8?','Başka bir X8 kullanılsın mı?'),
      '<p>'+t('The device identity differs. Switching clears your usual volume markers and speaker setup.',
        'Cihaz kimliği farklı. Değiştirirsen kayıtlı ses işaretleri ve hoparlör ayarları silinir.')+'</p>'+
      '<div class="linkPair"><div>'+t('Saved','Kayıtlı')+'<b>'+esc(old.ip)+'</b></div>'+
      '<div>'+t('New X8','Yeni X8')+'<b>'+esc(ip)+'</b></div></div>'+
      '<div class="linkButtons"><button id="cancelSwitch">'+t('Cancel','Vazgeç')+'</button>'+
      '<button id="switchX8">'+t('Use this X8','Bu X8’i kullan')+'</button></div>');
    button($('cancelSwitch'),()=>{stop();row(true);});
    button($('switchX8'),()=>{stop();connect(ip,'replace');});
  }
  function startSearch(auto=false){
    if(!available()||lookup||typeof api?.findX8!=='function')return;
    once=true;
    const id=++serial;
    lookup={id,auto};
    show(t('Finding your X8','X8 aranıyor'),
      '<div class="findProgress"></div><p>'+t('Checking local device announcements on your network.',
        'Yerel ağdaki cihaz duyuruları kontrol ediliyor.')+'</p>'+
      '<button id="cancelFind">'+t('Cancel','Vazgeç')+'</button>');
    button($('cancelFind'),stop);
    timer=setTimeout(()=>{if(lookup?.id===id){api.stop();window.x8Found(id,[],'timeout');}},8500);
    try{api.findX8(id);}catch(_){window.x8Found(id,[],'network');}
  }
  window.x8Found=(id,results,code)=>{
    if(lookup?.id!==id)return;
    const auto=lookup.auto;
    lookup=null;clearTimeout(timer);
    if(!available()){stop();return;}
    const seen=new Set(),rows=[];
    for(const r of Array.isArray(results)?results.slice(0,6):[]){
      const ip=parse(r?.ip);
      if(!ip||seen.has(ip))continue;
      seen.add(ip);rows.push({ip,same:r.same===true});
    }
    const matches=rows.filter(r=>r.same),last=saved();
    if(auto&&last.paired&&last.auto&&matches.length===1){
      stop();following=true;connect(matches[0].ip,'saved');return;
    }
    const title=rows.length?t('Choose an X8','X8 seç'):t('No X8 found','X8 bulunamadı');
    const guidance=code==='network'?t('Connect to the X8’s Wi-Fi network. Check whether a VPN is blocking local access.',
      'X8 ile aynı Wi-Fi ağına bağlan. VPN’in yerel erişimi engellemediğinden emin ol.'):
      t('Some devices don’t announce themselves. Enter or paste the address from About → Mobile Control.',
        'Bazı cihazlar ağda görünmez. Hakkında → Mobil Kontrol ekranındaki adresi yaz veya yapıştır.');
    show(title,(rows.length?rows.map(r=>'<button class="linkChoice" data-x8-ip="'+r.ip+'">'+
      '<span>'+(r.same?t('Saved X8','Kayıtlı X8'):'Luxsin X8')+'</span><b>'+r.ip+'</b>'+icon('next')+'</button>').join(''):
      '<p>'+guidance+'</p>')+'<button id="cancelFind">'+t('Enter address','Adres gir')+'</button>');
    for(const el of panel.querySelectorAll('[data-x8-ip]'))button(el,()=>{
      stop();connect(el.dataset.x8Ip,'manual');
    });
    button($('cancelFind'),()=>{stop();host.focus();host.select();});
  };
  window.onX8LinkError=(ip,mode,code)=>{
    if(!available())return;
    if(mode==='manual'&&code==='different'){review(ip);return;}
    if(mode==='saved'&&!following&&['offline','timeout','wrong_device','http','invalid_data'].includes(code)){
      startSearch(true);return;
    }
    following=false;
    if(mode==='replace')$('error').textContent=t('Couldn’t confirm the new X8. Connect again to review.',
      'Yeni X8 doğrulanamadı. Tekrar bağlanıp kontrol et.');
  };
  window.x8StartLink=()=>{
    if(once||!enabled)return;
    // Android can finish loading before the WebView becomes visible.
    // Defer that launch only, without reconnecting after a disconnect.
    if(suspended||document.hidden){pending=true;return;}
    pending=false;
    once=true;
    const last=saved();
    if(available()&&last.ip&&last.paired&&last.auto&&host.value===last.ip&&document.activeElement!==host)
      connect(last.ip,'saved');
  };
  const lifecycle=window.x8Lifecycle;
  window.x8Lifecycle=on=>{
    suspended=!on;if(!on)stop();lifecycle(on);
    if(on&&pending)window.x8StartLink();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stop();else if(pending)window.x8StartLink();
  });
  find.hidden=!enabled||typeof api?.findX8!=='function';
  button(find,()=>{if(!back())startSearch();});
  button($('remembered'),()=>connect(saved().ip,'manual'));
  button($('connect'),()=>connect(host.value,'manual'));
  host.onkeydown=e=>{if(e.isTrusted&&e.key==='Enter')connect(host.value,'manual');};
  host.oninput=()=>{once=true;row();};
  automatic.onchange=e=>{
    if(!e.isTrusted||!api.setAutoConnect(automatic.checked))row();
  };
  row(true);
  function update(v,kind){
    if(!enabled)return;
    if(v.state){
      if(panel.open)stop();
      following=false;
      // A fresh status can carry a DHCP move. Do not poll preferences for
      // each counter read or touch event.
      if(kind==='state'||kind==='start'||kind==='tab')row(true);
      return;
    }
    find.disabled=automatic.disabled=$('remembered').disabled=!!v.busy;
    if(kind==='stop'||kind==='pause'){stop();row(true);}
    if(kind==='error')row();
  }
  // Search from a lost session: a single saved match reconnects by itself.
  return {update,back,search:()=>startSearch(true),canSearch:()=>enabled&&typeof api?.findX8==='function'};
};
