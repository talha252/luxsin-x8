'use strict';
// Offline product data. A line output or headphone jack cannot identify a model.
window.X8Soundware=function({$,esc,icon,ui,levels,compareProfile}){
  const catalog={
    lyd5:{
      maker:'Dynaudio',name:'LYD 5',type:'Active nearfield monitor',
      metrics:[['Woofer','5 in'],['Amplifiers','2 × 50 W'],['Crossover','5.2 kHz']],
      rows:[
        ['Frequency range','60 Hz – 21 kHz','±3 dB at 85 dB'],
        ['Maximum SPL','106 dB','Pair at 1 m'],
        ['Inputs','Balanced XLR · RCA','RCA is unbalanced'],
        ['Drivers','MSP woofer · soft dome'],
        ['Enclosure','Rear port · two-way'],
        ['Amplification','Class D','50 W per driver'],
        ['Size per monitor','170 × 260 × 211 mm','Width × height × depth'],
        ['Weight','5.7 kg each']
      ],
      facts:'The published range describes the speaker. Placement and room reflections change what you hear at the listening position.',
      sources:['dynaudio.com/professional-audio/lyd/lyd-5','Dynaudio LYD user manual · DSP settings, page 19'],
      prefix:'LYD5 '
    },
    t5:{
      maker:'beyerdynamic',name:'T5',type:'3rd generation · Closed-back headphones',
      metrics:[['Impedance','32 Ω'],['At 1 mW','100 dB SPL'],['Weight','360 g']],
      rows:[
        ['Published range','5 Hz – 50 kHz','Tolerance unspecified'],
        ['Design','Over-ear · closed'],
        ['Drivers','Angled Tesla pair'],
        ['Cable','1.4 m · detachable','Wired on both sides'],
        ['Plug','3.5 mm','6.35 mm adapter'],
        ['Pads','Memory foam','Replaceable leatherette'],
        ['Weight','360 g','Without cable'],
        ['Article number','717789']
      ],
      note:'Understanding sensitivity',
      info:[
        ['100 dB SPL at 1 mW','This rating describes the manufacturer’s test condition. The X8 volume index alone cannot tell you the power delivered or sound pressure at your ear.'],
        ['Frequency range','The published endpoints give no indication of how much bass or treble you hear. Pad wear and fit can change the seal.']
      ],
      facts:'The T5 and LYD 5 have different rating conditions. Their published ranges cannot be compared as two measured EQ curves.',
      sources:['global.beyerdynamic.com/p/t5 · Technical data and FAQ'],
      prefix:'T5 '
    }
  };
  const tools=$('tools'),main=document.querySelector('main'),tabs=$('tabs');
  let selected='lyd5', opener=null;
  const updates=window.X8Updates({$,icon});
  function select(id){
    const g=catalog[id];selected=id;
    $('gearLyd').setAttribute('aria-pressed',String(id==='lyd5'));
    $('gearT5').setAttribute('aria-pressed',String(id==='t5'));
    const presets=window.X8Profiles.map((p,i)=>p.name.startsWith(g.prefix)?
      '<button data-profile="'+i+'">'+esc(p.name.slice(g.prefix.length))+'</button>':'').join('');
    const rear=id==='lyd5';
    $('specBody').classList.remove('rearOpen');
    const guide='<details class="panel gearNotes rearGuide"><summary>'+icon('mix')+'<span>Rear panel</span><span class="tapHint">Tap a switch</span>'+icon('next')+'</summary>'+
      '<div class="guideLayout"><div class="rearShell" role="group" aria-label="LYD 5 switch guide"></div><div id="rearInfo" class="rearInfo"></div></div></details>';
    $('specBody').innerHTML='<div class="panel gearPanel"><div class="gearHero"><div><small>'+esc(g.maker)+'</small><h1>'+g.name+'</h1><p>'+g.type+'</p></div>'+
      '<img src="'+id+'.svg" alt="" width="175" height="144"></div><div class="gearStats">'+
      g.metrics.map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div></div>'+
      (rear?guide:'')+
      '<button id="gearLevel" class="levelOpen">'+icon('signal')+'Listening level'+icon('next')+'</button>'+
      '<div class="specHeadline"><h3>Specifications</h3><span>Manufacturer data</span></div>'+
      '<dl class="panel specList">'+g.rows.map(([k,v,h])=>'<div><dt>'+k+'</dt><dd>'+v+(h?'<span>'+h+'</span>':'')+'</dd></div>').join('')+'</dl>'+
      (rear?'':'<details class="panel gearNotes"><summary>'+g.note+'</summary>'+g.info.map(([title,detail])=>'<p><strong>'+title+'</strong> '+detail+'</p>').join('')+'</details>')+
      '<div id="gearCompare" class="panel pad" '+(ui.view().state?'':'hidden')+'><h3>Compare a local profile</h3><div>'+presets+'</div></div>'+
      '<p class="small">'+g.facts+'</p><details class="sources"><summary>Sources</summary>'+g.sources.map(s=>'<p>'+s+'</p>').join('')+'</details>';
    $('gearLevel').onclick=()=>levels.open(id);
    if(rear){
      const panel=$('specBody').querySelector('.rearGuide');
      window.X8Rear(panel);
      panel.ontoggle=()=>{
        if(!panel.isConnected)return;
        $('specBody').classList.toggle('rearOpen',panel.open);
        tools.scrollTop=0;
      };
    }
    for(const button of $('specBody').querySelectorAll('[data-profile]')){
      button.onclick=()=>{
        const index=Number(button.dataset.profile);
        close();
        if(ui.view().state)compareProfile(index);
      };
    }
    tools.scrollTop=0;
  }
  function open(panel,model){
    if(tools.hidden){
      opener=document.activeElement;
      tools.hidden=false;main.inert=true;tabs.inert=true;
      document.body.classList.add('modalOpen');
    }
    const panels={gear:['specs','specTab'],units:['unitsPanel','unitsTab'],updates:['updates','updatesTab']};
    for(const [key,[area,button]] of Object.entries(panels)){
      $(area).hidden=key!==panel;
      $(button).setAttribute('aria-pressed',String(key===panel));
    }
    if(panel==='gear')select(model||selected);
    else if(panel==='units')levels.sync(ui.view());
    else updates.refresh();
    tools.scrollTop=0;
    $(panels[panel][1]).focus({preventScroll:true});
  }
  function close(){
    if(tools.hidden)return false;
    tools.hidden=true;main.inert=false;tabs.inert=false;
    document.body.classList.remove('modalOpen');
    if(opener?.isConnected)opener.focus({preventScroll:true});
    return true;
  }
  window.x8OpenUpdates=()=>{
    if(window.X8Rack?.isOpen()||document.querySelector('dialog[open]')||['visualizer','shade','levelTool','listeningHub'].some(id=>!$(id).hidden))return false;
    open('updates');
    return true;
  };
  $('more').onclick=()=>open('gear');
  for(const b of document.querySelectorAll('[data-tools]'))b.onclick=()=>open(b.dataset.tools);
  $('studioInfo').onclick=()=>open('gear',$('aiT5').getAttribute('aria-pressed')==='true'?'t5':'lyd5');
  $('specTab').onclick=()=>open('gear');
  $('unitsTab').onclick=()=>open('units');
  $('updatesTab').onclick=()=>open('updates');
  $('toolsDone').onclick=close;
  $('gearLyd').onclick=()=>select('lyd5');
  $('gearT5').onclick=()=>select('t5');
  return {units:()=>open('units'),close(){
    const guide=$('specBody').querySelector('.rearGuide[open]');
    if(!tools.hidden&&!$('specs').hidden&&guide){
      guide.open=false;guide.querySelector('summary').focus({preventScroll:true});return true;
    }
    return close();
  }};
};
