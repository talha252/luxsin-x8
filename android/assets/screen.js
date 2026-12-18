'use strict';
(function(){
  const $=id=>document.getElementById(id), ui=window.Monitor;
  const esc=x=>String(x??'—').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const icon=id=>'<svg class="i" aria-hidden="true"><use href="#'+id+'"/></svg>';
  const list=rows=>'<div class="list">'+rows.map(([key,val])=>'<div class="row"><span>'+esc(key)+'</span><b>'+esc(val)+'</b></div>').join('')+'</div>';
  const stats=rows=>'<div class="stats">'+rows.map(([key,val])=>'<div><small>'+esc(key)+'</small><strong>'+esc(val)+'</strong></div>').join('')+'</div>';
  const yes=v=>v===1?'On':v===0?'Off':'Unknown';
  const names=['USB','USB-C','Coaxial','Optical','Bluetooth','I²S'],routes=['XLR','RCA','Headphones','XLR + RCA'];
  const filters=['Low pass','High pass','Band pass','Notch','Peak','Low shelf','High shelf','All pass','LP 1st','HP 1st','Bypass'];
  const age=t=>t?Math.max(0,Math.floor((Date.now()-t)/1000))+' s ago':'—';
  const format=raw=>{
    const s=String(raw||'');
    const a=s.match(/(\d{2,6}(?:[.,]\d+)?)\s*(k?)hz/i);
    let hz=a?Number(a[1].replace(',','.'))*(a[2]?1000:1):0;
    if(!Number.isInteger(hz)||hz<8000||hz>768000)hz=0;
    return {hz, direct:/\bDSD/i.test(s)||hz>192000};
  };
  const collection=window.X8Collection(window.X8Files,window.X8);
  window.X8Locale.start(collection.get().lang);
  let tab='dashboard',choice=null,lastList='',lastRender='';
  const local=window.X8Profiles;
  let draftPreset=null;
  const newComparison=()=>({open:false,profile:0,withTrim:false,pin:null});
  let compare=newComparison();
  const overview=window.X8Overview({$,esc,icon,age,format,names,routes,yes,actions:{
    bank(){choice=null;compare.open=false;switchTab('equalizer');},
    compare(){compare.open=true;compare.pin=null;switchTab('equalizer');},
    studio(){switchTab('studio');},
    session(){switchTab('events');},
    load(){ui.eq(true);},
    refresh:ui.refresh
  }});
  let probeHz=1000;
  function chart(model,ref,referenceLabel='X8 selection'){
    const points=model.points,all=points.concat(ref?.points||[]);
    const peak=Math.max(...all.map(p=>p[1])),low=Math.min(...all.map(p=>p[1]));
    const lo=Math.max(-60,Math.floor(Math.min(-5,low-1)/3)*3);
    const hi=Math.min(60,Math.ceil(Math.max(5,peak+1)/3)*3);
    const max=points[points.length-1][0],xx=f=>33+278*Math.log(f/20)/Math.log(max/20);
    const yy=g=>12+133*(hi-Math.max(lo,Math.min(hi,g)))/(hi-lo);
    const path=array=>array.map(([f,g],i)=>(i?'L':'M')+xx(f).toFixed(2)+' '+yy(g).toFixed(2)).join(' ');
    const d=path(points);
    let grid='';
    for(const f of [20,100,1000,10000,20000]){
      if(f>max)continue;
      const x=xx(f);const anchor=f===20000?'end':f===10000&&max>=20000?'end':'middle';grid+='<path d="M'+x+' 12V145" stroke="#333a40"/><text x="'+x+'" y="161" text-anchor="'+anchor+'">'+(f>=1000?f/1000+'k':f)+'</text>';
    }
    for(const db of [lo,0,hi]){
      const y=yy(db);grid+='<path d="M33 '+y+'H311" stroke="'+(db===0?'#747880':'#34383c')+'"/><text x="25" text-anchor="end" y="'+(y+3)+'">'+db+'</text>';
    }
    const html='<svg viewBox="0 0 320 167" class="chart" role="img" aria-label="Modeled response. Drag to inspect or enter a frequency below."><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#f7bc6d" stop-opacity=".34"/><stop offset="1" stop-color="#f7bc6d" stop-opacity=".01"/></linearGradient></defs><g font-family="monospace" font-size="12" fill="#b2b6bc">'+grid+'</g><path d="'+d+' L311 145H33Z" fill="url(#fill)"/>'+
      (ref?'<g fill="none"><path id="reference" d="'+path(ref.points)+'" stroke="#8be3c6" stroke-width="1.6" stroke-dasharray="5 3"/></g>':'')+
      '<path d="'+d+'" fill="none" stroke="#f8c679" stroke-width="2.2" stroke-linejoin="round"/><line id="cursor" y1="12" y2="145" stroke="#ddd" opacity=".6"/><circle id="dot" r="4" fill="#f8c679" stroke="#14171a"/>'+
      (ref?'<circle id="refDot" r="3.5" fill="#8be3c6" stroke="#14171a"/>':'')+'</svg>'+
      (low<lo||peak>hi?'<div class="small">Display clipped at '+lo+' to '+hi+' dB.</div>':'')+
      '<div class="inspect"><label><input id="probe" type="number" min="20" max="'+Math.floor(max)+'" inputmode="numeric" aria-label="Inspect frequency in hertz"> Hz</label>'+
      '<span>'+(compare.open&&ref?'Local':'Preview')+'<b id="sample"></b></span>'+(ref?'<span>'+referenceLabel+'<b id="refSample"></b></span>':'<span>Drag curve<br>or enter Hz</span>')+'</div>'+
      (ref&&compare.open?'<div class="delta"><span>Local minus reference</span><strong id="delta"></strong></div>':'');
    function bind(){
      const svg=document.querySelector('.chart'),field=$('probe');
      function inspect(hz,updateField=true){
        probeHz=Math.min(Math.floor(max),Math.max(20,Math.round(hz)));
        if(updateField)field.value=probeHz;
        const x=xx(probeHz);
        $('cursor').setAttribute('x1',x);$('cursor').setAttribute('x2',x);
        function mark(curve,dot,sample){
          const gain=curve.gainAt(probeHz);
          $(dot).setAttribute('cx',x);$(dot).setAttribute('cy',yy(gain));
          $(sample).textContent=gain<=-160?'≤ −160 dB':dec(gain);
        }
        mark(model,'dot','sample');
        if(ref){
          mark(ref,'refDot','refSample');
          if($('delta')){
            const a=model.gainAt(probeHz),b=ref.gainAt(probeHz);
            $('delta').textContent=Math.min(a,b)<=-160?'Below plot floor':dec(a-b);
          }
        }
      }
      function pick(e){
        const r=svg.getBoundingClientRect(),u=((e.clientX-r.left)*320/r.width-33)/278;
        inspect(20*Math.pow(max/20,Math.max(0,Math.min(1,u))));
      }
      svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);pick(e);};
      svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))pick(e);};
      field.oninput=()=>{
        if(field.value&&field.validity.valid){inspect(field.valueAsNumber,false);return;}
        for(const id of ['sample','refSample','delta'])if($(id))$(id).textContent='—';
      };
      field.onblur=()=>inspect(field.value&&Number.isFinite(field.valueAsNumber)?field.valueAsNumber:probeHz);
      field.onkeydown=e=>{if(e.key==='Enter')field.blur();};
      inspect(probeHz);
    }
    return {html,bind};
  }
  const dec=n=>Math.abs(n)<.005?'0.00 dB':(n>0?'+':'')+n.toFixed(2)+' dB';
  const presetName=(p,i)=>p.name||('Preset '+i);
  function filterTable(p){
    if(!Array.isArray(p.filters)||!p.filters.length)return '';
    return '<h3 class="subhead">Filter bank · '+p.filters.length+'</h3><div class="panel pad"><table><thead><tr><th>Type</th><th>Hz</th><th>dB</th><th>Q</th></tr></thead><tbody>'+
      p.filters.map(f=>'<tr><td>'+esc(filters[f.type]??String(f.type??'—').replaceAll('_',' ').toLowerCase())+'</td><td>'+esc(f.fc)+'</td><td>'+esc(f.gain)+'</td><td>'+esc(f.q)+'</td></tr>').join('')+'</tbody></table></div>';
  }
  function renderCompare(v,el,html){
    const data=(v.live||v.demo)&&v.eqAt?v.peq:null;
    const device=data?.peq||[],active=data?.peqSelect;
    const bank=draftPreset?[...local,draftPreset]:local;
    const selected=device[active],localPreset=bank[compare.profile]||bank[0];
    const {hz,direct}=format(v.state.audioFormat);
    const rate=hz&&!direct?hz:48000;
    const pin=compare.pin;
    // A pinned slot can be deleted or replaced by a different controller.
    // Never show another preset in its place without an explicit choice.
    const replaced=pin&&data&&JSON.stringify(device[pin.slot])!==pin.signature;
    const reference=replaced?null:pin?device[pin.slot]:selected;
    const shape=p=>compare.withTrim?p:{...p,preamp:0};
    const model=window.X8EQ.response(shape(localPreset),rate);
    const other=reference&&!reference.invalid?window.X8EQ.response(shape(reference),rate):null;
    const ref=other?.points.length?other:null;
    const source=v.demo?'Demo':'X8';
    const keyName=(p,i)=>esc((i+1)+' · '+presetName(p,i));
    const auto=selected?'Follow · '+keyName(selected,active):'Follow selection · unavailable';
    const opts=device.map((p,i)=>'<option value="'+i+'" '+(pin?.slot===i&&!replaced?'selected':'')+'>'+keyName(p,i)+'</option>').join('');
    const status=v.eqError||(!v.live&&!v.demo?'Offline. Waiting for a fresh X8 snapshot.':
      !data?'Waiting for preset data…':replaced?'The pinned preset changed. Reselect a reference.':
      !device.length?'No presets reported.':!reference?'Selection unknown. Choose a reference above.':
      !ref?'Reference unavailable. Check its filter types and preamp.':'');
    html+='<div class="comparisonInputs"><label for="localPreset">Local profile</label><select id="localPreset">'+
      bank.map((p,i)=>'<option value="'+i+'" '+(i===compare.profile?'selected':'')+'>'+esc(p.name)+'</option>').join('')+
      '</select><label for="referencePreset">'+source+' reference</label><select id="referencePreset" '+(!device.length?'disabled':'')+'>'+
      (replaced?'<option value="changed" selected disabled>Choose again</option>':'')+
      '<option value="auto">'+auto+'</option>'+opts+'</select></div>';
    html+='<p class="small previewHint">Preview only · X8 settings stay unchanged.</p>';
    if(status)html+='<p id="refError" class="warning">'+esc(status)+'</p>';
    if((data?.peqEnable??v.state.peqEnable)===0)html+='<p class="warning">PEQ is off in the reported settings.</p>';
    if(direct)html+='<p class="warning">This format may bypass EQ. Showing a 48 kHz reference.</p>';
    html+='<div class="panel pad comparePlot"><div class="row"><h3>Response model</h3><span class="chip">'+(rate/1000)+' kHz'+(!hz||direct?' ref.':'')+'</span></div>'+
      '<div class="pair mode"><button id="filtersOnly" aria-pressed="'+(!compare.withTrim)+'">Filters only</button><button id="withTrim" aria-pressed="'+compare.withTrim+'">With preamp</button></div>';
    const graph=chart(model,ref,source+' reference');
    html+=graph.html+'<div class="key"><span>'+esc(localPreset.name)+'</span>'+
      (ref?'<span>'+esc(presetName(reference,pin?pin.slot:active))+'</span>':'')+'</div>'+
      '<div class="frequencies">'+localPreset.filters.map(b=>'<button data-hz="'+b.fc+'">'+b.fc+' Hz</button>').join('')+'</div></div>';
    html+='<p class="small">'+(compare.withTrim?'Both curves include their listed preamps.':'Preamps are excluded so you can compare tone directly.')+
      ' Automatic compensation and analog gain are unknown.</p>';
    const preamp=p=>Number.isFinite(p?.preamp)?dec(p.preamp)+(p.autoPre===1?' · Auto':''):'Unknown';
    html+='<div class="panel pad trims">'+list([['Local preamp',preamp(localPreset)],...(ref?[[source+' preamp',preamp(reference)]]:[])])+'</div>'+
      filterTable(localPreset);
    el.innerHTML=html;
    graph.bind();
    const redraw=()=>{lastRender='';equalizer(v);};
    $('localPreset').onchange=e=>{compare.profile=Number(e.target.value);redraw();};
    $('referencePreset').onchange=e=>{
      const value=e.target.value,slot=Number(value);
      compare.pin=value==='auto'?null:{slot,signature:JSON.stringify(device[slot])};redraw();
    };
    $('filtersOnly').onclick=()=>{compare.withTrim=false;redraw();};
    $('withTrim').onclick=()=>{compare.withTrim=true;redraw();};
    for(const b of el.querySelectorAll('[data-hz]'))b.onclick=()=>{
      $('probe').value=b.dataset.hz;$('probe').dispatchEvent(new Event('input'));
    };
  }
  function equalizer(v){
    const data=v.peq,el=$('equalizer'),presets=data?.peq||[];
    const id=JSON.stringify([data,v.live,v.eqError,v.eqLoading,v.eqAt,v.state.audioFormat,v.state.peqEnable,choice,compare]);
    if(id===lastRender)return;
    lastRender=id;
    let graph;
    let html='<div class="row pageTitle"><h2>Parametric EQ</h2>'+(v.demo?'':'<button id="readEq" class="gold" aria-label="Refresh presets" '+(!v.live||v.eqLoading?'disabled':'')+'>'+icon('refresh')+'</button>')+'</div>';
    html+='<div class="pair views"><button id="bankTab" aria-pressed="'+(!compare.open)+'">'+(v.demo?'Demo':'X8')+' presets</button><button id="compareTab" aria-pressed="'+compare.open+'">Compare EQ</button></div>';
    if(compare.open){
      renderCompare(v,el,html);
    }else if(!data||!presets.length){
      html+='<div class="panel pad"><h3>'+(v.eqError?'Couldn’t load EQ':!v.live&&!v.demo?'Waiting for X8':data?'No presets reported':'Reading presets…')+'</h3><p>'+esc(v.eqError||'Previewing EQ leaves all X8 settings unchanged.')+'</p></div>';
    }else{
      const key=JSON.stringify(presets.map(p=>p.name));
      if(key!==lastList||choice===null||!presets[choice])choice=presets[data.peqSelect]?data.peqSelect:0;
      lastList=key;
      const p=presets[choice];
      const {hz,direct}=format(v.state.audioFormat);
      const rate=(!hz||direct)?48000:hz;
      const result=window.X8EQ.response(p,rate);
      html+='<select id="pick" aria-label="Preview preset">'+presets.map((p,i)=>'<option value="'+i+'" '+(i===choice?'selected':'')+'>'+esc(p.name||('Preset '+i))+(i===data.peqSelect?(v.demo?' · Demo selection':' · Selected on X8'):'')+'</option>').join('')+'</select>'+
        '<p class="small" style="margin:9px 0 16px">Preview only. Choosing a preset here never applies it.</p>';
      if((data.peqEnable??v.state.peqEnable)===0)html+='<p class="warning">PEQ is off in the reported settings.</p>';
      if(direct)html+='<p class="warning">The reported format may bypass EQ. The curve is a reference only.</p>';
      if(!v.eqAt)html+='<p class="warning">Last preset snapshot. Refresh to check for changes.</p>';
      html+='<div class="panel pad"><div class="row"><h3>Response model</h3><span class="chip">'+(rate/1000)+' kHz'+(!hz||direct?' ref.':'')+'</span></div>';
      if(result.points.length){
        const selected=presets[data.peqSelect];
        const ref=selected&&choice!==data.peqSelect?window.X8EQ.response(selected,rate):null;
        graph=chart(result,ref?.points.length?ref:null,v.demo?'Demo selection':'X8 selection');
        html+=graph.html;
        if(ref)html+='<p class="comparison">'+(ref.points.length?'Dashed · '+esc(selected.name||('Preset '+data.peqSelect)):'The selected preset cannot be modeled.')+'</p>';
        html+=stats([['Preamp',dec(result.preampDb)],['Peak',dec(result.peakDb)],['At',Math.round(result.peakHz)+' Hz']])+
          (result.peakDb>.05?'<p class="warning" style="margin-top:10px">The modeled boost may clip a full-scale signal.</p>':'');
      }else html+='<p style="margin-top:14px">'+(p.invalid?'This preset could not be decoded. Select another preset.':esc(result.unsupported.join('. ')))+'</p>';
      html+='</div><p class="small">'+(p.autoPre===1?'Automatic preamp is enabled. ':'')+'Model includes reported preamp, excludes automatic gain compensation. The actual analog response is unknown.</p>';
      html+=filterTable(p);
    }
    if(!compare.open)el.innerHTML=html;
    $('bankTab').onclick=()=>{compare.open=false;lastRender='';equalizer(v);};
    $('compareTab').onclick=()=>{compare.open=true;lastRender='';equalizer(v);};
    if(graph)graph.bind();
    if($('pick'))$('pick').onchange=e=>{choice=Number(e.target.value);lastRender='';equalizer(v);};
    if($('readEq'))$('readEq').onclick=ui.refreshEq;
  }
  const checks=[['Status','syncData'],['Counter','msgCount'],['EQ presets','syncPeq']];
  const hints={
    changed:'The X8 changed during the check. Try again when it is idle.',
    conflict:'Status and EQ disagree. Wait for the X8 to settle, then run the check again.',
    paused:'The check stopped when the app left the foreground. Run it again.',
    timeout:'The read timed out. Check Wi-Fi and retry.',
    offline:'Check the X8 address and make sure both devices are on the same local network.',
    invalid_data:'The reply could not be decoded. Copy the report to identify the failing read.',
    wrong_device:'The address did not identify a Luxsin X8. Check About → Mobile Control.',
    denied:'Local network access was denied. Check the app permissions.'
  };
  let lastCheck;
  function paintCheck(v){
    const d=v.diagnostic, box=$('check'), connected=!!v.state;
    box.hidden=v.demo||(connected?tab!=='events':!d);
    if(box.hidden){if(!d)lastCheck=null;return;}
    const parent=connected?$('connected'):$('failedCheck');
    if(box.parentElement!==parent)parent.insertBefore(box,connected?$('events'):null);
    const key=JSON.stringify([connected,d]);
    if(lastCheck===key)return;
    lastCheck=key;
    const failed=d?.rows.find(x=>x.code!=='ok');
    const warning=failed||d?.unreadable;
    $('checkTitle').textContent=d&&!d.running?'Last check':'Connection check';
    $('checkTag').textContent=!d?'Read only':d.running?'Reading…':warning?'Review':'Passed';
    $('checkTag').className='chip'+(!d||d.running?'':warning?' warning':' ok');
    $('checkHelp').textContent=!d?'Read status, the change counter and EQ presets once. Your X8 settings stay unchanged.':
      d.running?'Checking '+checks[d.rows.length][0].toLowerCase()+'…':
      failed?hints[failed.code]||'A read failed. Copy the report for the error code.':
      d.unreadable?'The X8 answered all three reads. Some presets could not be decoded.':
      d.total===0?'All three reads passed. The X8 returned an empty preset bank.':
      'All three reads passed. Compare the selected preset with the X8.';
    $('checkRows').innerHTML=!d?'':checks.map(([name,endpoint],i)=>{
      const row=d.rows.find(x=>x.kind===['state','counter','peq'][i]);
      const label=!row?d.running?(d.rows.length===i?'Reading…':'Waiting'):'Skipped':
          (row.code==='ok'?(i===2&&d.unreadable?'Partial':'Pass'):row.code.replaceAll('_',' '))+' · '+row.ms+' ms';
      return '<div class="row"><span>'+name+'<code>'+endpoint+'</code></span><b class="'+
        (row?row.code==='ok'&&!(i===2&&d.unreadable)?'pass':'warning':'')+'">'+esc(label)+'</b></div>';
    }).join('')+(d.total===null?'':'<p class="small">'+d.total+' preset'+(d.total===1?'':'s')+' · '+
      d.unreadable+' unreadable · '+d.recovered+' reconnect'+(d.recovered===1?'':'s')+'</p>');
    $('runCheck').hidden=!connected;
    $('runCheck').disabled=!!d?.running;
    $('runCheck').textContent=!d?'Run check':d.running?'Checking…':'Run again';
    $('copyReport').hidden=!d||d.running;
    $('copyMessage').textContent=!d||d.running?'':'Report excludes your IP, preset names and audio settings.';
    $('manualCopy').hidden=true;$('manualCopy').textContent='';
  }
  $('runCheck').onclick=ui.runCheck;
  $('copyReport').onclick=()=>{
    const report=ui.report();
    if(!report)return;
    let copied=false;
    try{copied=!!window.X8?.copyReport(report);}catch(e){}
    $('copyMessage').textContent=copied?'Copied. Paste the report into the chat.':'Press and hold the text below to copy it.';
    $('manualCopy').hidden=copied;
    $('manualCopy').textContent=copied?'':report;
  };
  function activity(v){
    const a=v.state;
    $('events').innerHTML='<h2 class="pageTitle">Device activity</h2><div class="panel pad">'+stats([['Counter',a.msgCount],['Reads',v.checks],['Last read',v.latency===null?'—':v.latency+' ms']])+'</div>'+
      '<div class="panel pad"><h3>Reported values</h3>'+list([['Firmware ID',v.demo?'Sample':a.version],['Screen brightness index',a.screenLight],['Headphone gain index',a.dacGain],['Volume direct index',a.dacVolumeDirect],['PCM filter index',a.pcm],['Dynamic range mode',yes(a.dreMode)],['Full snapshot',v.demo?'Sample':age(v.observed)]])+'</div>'+
      '<div class="row subhead">Session history<span class="small">Only on this screen</span></div>'+
      v.events.map(e=>'<div class="event"><time>'+new Date(e.time).toTimeString().slice(0,8)+'</time><strong>'+esc(e.message)+'</strong></div>').join('');
  }
  function switchTab(next){
    if(next==='studio'){
      $('equalizer').textContent='';
      studio.show(ui.view());
    }else studio.hide();
    tab=next;lastRender='';
    $('dashTools').hidden=next!=='dashboard';
    $('connected').classList.toggle('studioTab',next==='studio');
    document.querySelectorAll('[data-tab]').forEach(b=>{
      const selected=b.dataset.tab===next;
      b.classList.toggle('active',selected);$(b.dataset.tab).hidden=!selected;
      if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    });
    ui.eq(tab==='equalizer');paint(ui.view(),'tab');scrollTo(0,0);
  }
  function paint(v,kind){
    const seen=!!v.state,waiting=!seen&&v.connected&&v.busy,wasWelcome=!$('welcome').hidden;
    $('welcome').hidden=seen;$('connected').hidden=$('tabs').hidden=!seen;
    $('connect').disabled=waiting;$('host').disabled=waiting;
    $('openStudio').disabled=waiting;
    $('connect').textContent=waiting?'Checking X8…':'Connect read-only';
    $('error').textContent=v.reason;
    $('status').className=v.demo?'demo':v.live?'live':seen?'stale':'';
    $('status').querySelector('span').textContent=v.demo?'Demo':v.live?'Live · Read only':seen?'Stale':waiting?'Connecting':'Offline';
    $('status').disabled=!seen;
    paintCheck(v);
    if(!seen){overview.reset();$('shade').hidden=true;$('studio').hidden=true;studio.hide();for(const id of ['dashboard','events','equalizer','banner','detail'])$(id).textContent='';choice=null;lastList=lastRender='';compare=newComparison();return;}
    if(wasWelcome){switchTab('dashboard');return;}
    $('banner').classList.toggle('demoStrip',v.demo);
    $('banner').textContent=v.demo?'Sample data · No X8 connected':!v.live?
      'Last known state · '+age(v.observed)+'. '+v.reason:'';
    $('detail').textContent=v.demo?'Demo uses fictional device data. No X8 is connected.':
      'Luxsin X8 · '+v.ip+'\nLast snapshot '+age(v.observed)+'\nGET requests only · Trusted local networks only';
    $('retry').hidden=v.demo;
    $('stop').textContent=v.demo?'Exit demo':'Disconnect';
    if(tab==='dashboard')overview.render(v);
    if(tab==='equalizer')equalizer(v);
    if(tab==='events')activity(v);
  }
  function hide(){
    $('shade').hidden=true;
    if(!$('status').disabled)$('status').focus({preventScroll:true});
  }
  const tools=window.X8Soundware({$,esc,icon,ui,compareProfile(index){
    compare=newComparison();compare.profile=index;compare.open=true;switchTab('equalizer');
  }});
  window.x8Back=()=>{
    if(library.back()||tools.close())return true;
    if(!$('shade').hidden){hide();return true;}
    if(!$('studio').hidden){
      if(studio.back?.())return true;
      if(!ui.view().state){$('studioBack').click();return true;}
    }
    if(ui.view().state&&tab!=='dashboard'){switchTab('dashboard');return true;}
    return false;
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&window.x8Back())e.preventDefault();
    if(e.key==='Tab'&&!$('shade').hidden){
      const first=$('close'),last=$('stop');
      if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault();}
      else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}
    }
  });
  const studio=window.X8Studio({
    chart,filterTable,stats,collection,
    compare(preset){
      draftPreset=preset;
      compare={...newComparison(),open:true,profile:local.length};
      switchTab('equalizer');
    },
    invalidate(){
      draftPreset=null;
      if(compare.profile===local.length)compare=newComparison();
    }
  });
  const library=window.X8Library({$,esc,icon,collection,ui,studio,
    edit(v,model){
      if(ui.view().state)switchTab('studio');else $('openStudio').click();
      if(v)studio.loadVersion(v);else $(model==='lyd5'?'aiLyd':'aiT5').click();
    }
  });
  $('openStudio').onclick=()=>{
    if(ui.view().connected)return;
    $('welcome').hidden=true;$('studio').hidden=false;
    studio.show(ui.view());scrollTo(0,0);
  };
  $('studioBack').onclick=()=>{
    studio.hide();$('studio').hidden=true;$('welcome').hidden=false;scrollTo(0,0);
  };
  $('status').onclick=()=>{paint(ui.view(),'age');$('shade').hidden=false;$('close').focus();};
  $('close').onclick=hide;$('shade').onclick=e=>{if(e.target===$('shade'))hide();};
  $('stop').onclick=()=>{hide();ui.stop();scrollTo(0,0);};
  $('retry').onclick=()=>{hide();ui.refresh();};
  $('host').value=window.X8?.getAddress()||'';
  $('connect').onclick=()=>{const ip=$('host').value.trim();$('host').blur();ui.connect(ip,false);};
  $('host').onkeydown=e=>{if(e.key==='Enter')$('connect').click();};
  $('demo').onclick=()=>ui.connect('',true);
  $('openLab').onclick=$('navLab').onclick=()=>{if(window.X8)window.X8.openSimulator();else location.href='simulator.html';};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  window.onMonitorChange=paint;
  setInterval(()=>{const v=ui.view();if(v.state&&!v.demo&&(!v.live||!$('shade').hidden||tab==='events'))paint(v,'age');},1000);
  paint(ui.view(),'start');
})();
