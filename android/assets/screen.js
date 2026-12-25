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
    const hz=window.X8LiveModel.pcmRate({audioFormat:s});
    return {hz, direct:/\bDSD/i.test(s)||hz>192000};
  };
  const collection=window.X8Collection(window.X8Files,window.X8);
  window.X8Locale.start(collection.get().lang);
  let tab='dashboard',choice=null,lastList='',lastRender='';
  const local=window.X8Profiles;
  let draftPreset=null, editPicked=null;
  const newComparison=()=>({open:false,profile:0,withTrim:false,pin:null});
  let compare=newComparison();
  const dial=window.X8Dial({$,ui,icon});
  const levels=window.X8Level({$,ui,icon});
  for(const [id,glyph] of Object.entries({openRack:'rack',specTab:'headphones',unitsTab:'meter',updatesTab:'update',toolsDone:'check'})){
    $(id).insertAdjacentHTML('afterbegin',window.X8Icons.svg(glyph));
  }
  // The phone playback capture and the built-in microphone are distinct sources.
  // Opening the rack itself must not request a microphone permission.
  function openRack(e){
    if(!e.isTrusted||window.X8Rack.isOpen())return;
    dial.cancel();
    visualizer.close(false);
    $('openRack').focus({preventScroll:true});
    window.X8Rack.open();
  }
  const visualizer=window.X8Visualizer({$,ui,icon,dial,openRack});
  const overview=window.X8Overview({$,esc,icon,age,format,names,routes,yes,processing:v=>quick.render(v),actions:{
    units(){dial.cancel();tools.units();},
    bank(){choice=null;compare.open=false;switchTab('equalizer');},
    edit(e){
      if(!e.isTrusted||tab!=='dashboard'||!ui.view().state)return;
      dial.cancel();workbench.open();
    },
    studio(){switchTab('studio');},

    controls(e,pane){if(e.isTrusted){dial.cancel();controls.open(pane);}},
    presets(e){if(e.isTrusted){dial.cancel();presets.open();}},
    load(){ui.eq(true);}
  }});
  let probeHz=1000;
  function chart(model,ref,referenceLabel='X8 selection',home=false){
    const points=model.points,all=points.concat(ref?.points||[]);
    const peak=Math.max(...all.map(p=>p[1])),low=Math.min(...all.map(p=>p[1]));
    const lo=Math.max(-60,Math.floor(Math.min(-5,low-1)/3)*3);
    const hi=Math.min(60,Math.ceil(Math.max(5,peak+1)/3)*3);
    const max=points[points.length-1][0],xx=f=>33+278*Math.log(f/20)/Math.log(max/20);
    const bottom=home?196:145;
    const yy=g=>12+(bottom-12)*(hi-Math.max(lo,Math.min(hi,g)))/(hi-lo);
    const path=array=>array.map(([f,g],i)=>(i?'L':'M')+xx(f).toFixed(2)+' '+yy(g).toFixed(2)).join(' ');
    const d=path(points);
    let grid='';
    for(const f of [20,100,1000,10000,20000]){
      if(f>max)continue;
      const x=xx(f);const anchor=f===20000?'end':f===10000&&max>=20000?'end':'middle';grid+='<path d="M'+x+' 12V'+bottom+'" stroke="#333a40"/><text x="'+x+'" y="'+(bottom+16)+'" text-anchor="'+anchor+'">'+(f>=1000?f/1000+'k':f)+'</text>';
    }
    for(const db of [lo,0,hi]){
      const y=yy(db);grid+='<path d="M33 '+y+'H311" stroke="'+(db===0?'#747880':'#34383c')+'"/><text x="25" text-anchor="end" y="'+(y+3)+'">'+db+'</text>';
    }
    const html='<svg viewBox="0 0 320 '+(bottom+22)+'" class="chart" role="img" aria-label="'+(home?'Drag to inspect the curve. Open Details to enter a frequency.':'Modeled response. Drag to inspect or enter a frequency below.')+'"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#f7bc6d" stop-opacity=".34"/><stop offset="1" stop-color="#f7bc6d" stop-opacity=".01"/></linearGradient></defs><g font-family="monospace" font-size="12" fill="#b2b6bc">'+grid+'</g><path d="'+d+' L311 '+bottom+'H33Z" fill="url(#fill)"/>'+
      (ref?'<g fill="none"><path id="reference" d="'+path(ref.points)+'" stroke="#8be3c6" stroke-width="1.6" stroke-dasharray="5 3"/></g>':'')+
      '<path d="'+d+'" fill="none" stroke="#f8c679" stroke-width="2.2" stroke-linejoin="round"/><line id="cursor" y1="12" y2="'+bottom+'" stroke="#ddd" opacity=".6"/><circle id="dot" r="4" fill="#f8c679" stroke="#14171a"/>'+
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
        $('sample').dataset.frequency=probeHz+' Hz';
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
        if(home){
          $('toneMid').hidden=true;
          $('toneAt').hidden=false;
          $('toneAt').textContent=probeHz+' Hz · '+$('sample').textContent;
          svg.classList.add('probing');
        }
      }
      svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);pick(e);};
      svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))pick(e);};
      if(home)svg.onlostpointercapture=()=>{
        if(!svg.isConnected)return;
        $('toneMid').hidden=false;
        $('toneAt').hidden=true;
        svg.classList.remove('probing');
      };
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
  const changing=v=>v.peqAction==='sending'||v.peqAction==='verifying';
  // The amber profile and pinned reference are previews. The live control
  // always names the selected hardware preset, even when both previews differ.
  function peqControl(v,compact=false){
    if(v.demo||!v.live||!v.eqAt||!v.peq)return '';
    const {peqSelect:index,peqEnable:flag,peq:presets}=v.peq;
    const preset=presets[index],valid=preset&&!preset.invalid;
    const route=routes[v.state.output];
    const pending=changing(v),on=flag===1&&!pending;
    const messages={
      changed:'X8 selection changed. Review before enabling.',
      unconfirmed:'Couldn’t confirm PEQ. Check the X8.',
      failed:'No confirmation. Refresh or use HP-EQ on the X8.'
    };
    const caption=pending?(v.peqAction==='sending'?'Enabling PEQ…':'Checking PEQ…'):
      on?'PEQ on':flag===0?'PEQ off':'PEQ unknown';
    const note=messages[v.peqAction]||(!valid||!route?'Check the selected preset on the X8.':'');
    const bypass=v.state.audio_enable===0||v.state.dsp_enable===0;
    const button=!pending&&valid&&route&&flag===0;
    const hint=compact?' hidden':'';
    return '<div class="peqControl'+(on&&!bypass&&!format(v.state.audioFormat).direct?' enabled':'')+'">'+
      '<div class="peqLine"><div role="status"><div class="peqState"><i></i><b>'+caption+'</b>'+
      (route?'<span>'+esc(route)+'</span>':'')+'</div>'+
      (valid?'<div id="peqTarget"'+hint+'><span>Selected on X8</span> <bdi translate="no">'+esc(presetName(preset,index))+'</bdi></div>':'')+
      '</div>'+(button?'<button id="enablePeq" aria-describedby="peqTarget" '+(ui.canEnablePeq()?'':'disabled')+'>Enable PEQ</button>':'')+'</div>'+
      (note?'<p class="warning" role="alert">'+note+'</p>':'')+
      (bypass?'<p>DSP processing is off. Check Bypass on the X8.</p>':'')+'</div>';
  }
  function renderCompare(v,el,html,detailView){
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
    html+='<p class="small previewHint">Local curve · Preview only</p>';
    if(status)html+='<p id="refError" class="warning">'+esc(status)+'</p>';
    html+=peqControl(v);
    if(direct)html+='<p class="warning">This format may bypass EQ. Showing a 48 kHz reference.</p>';
    html+='</div><div class="eqVisual"><div class="panel pad eqPlot comparePlot"><div class="row eqRate">'+
      '<div class="pair mode" role="group" aria-label="Response model"><button id="filtersOnly" aria-pressed="'+(!compare.withTrim)+'">Filters only</button><button id="withTrim" aria-pressed="'+compare.withTrim+'">With preamp</button></div>'+
      '<span class="chip">'+(rate/1000)+' kHz'+(!hz||direct?' ref.':'')+'</span></div>';
    const graph=chart(model,ref,source+' reference');
    const legend='<span>'+esc(localPreset.name)+'</span>'+
      (ref?'<span>'+esc(presetName(reference,pin?pin.slot:active))+'</span>':'');
    html+=graph.html+'<div class="key">'+legend+'</div></div>';
    const preamp=p=>Number.isFinite(p?.preamp)?dec(p.preamp)+(p.autoPre===1?' · Auto':''):'Unknown';
    const details='<div class="eqNames" translate="no">'+legend+'</div><p class="small">'+
      (compare.withTrim?'Both curves include their listed preamps.':'Preamps are excluded so you can compare tone directly.')+
      ' Automatic compensation and analog gain are unknown.</p><div class="panel pad trims">'+
      list([['Local preamp',preamp(localPreset)],...(ref?[[source+' preamp',preamp(reference)]]:[])])+'</div>';
    const jumps='<div class="frequencies">'+(localPreset.filters.length<=3?
      localPreset.filters.map(b=>'<button data-hz="'+b.fc+'">'+b.fc+' Hz</button>').join(''):
      '<select id="eqJump" aria-label="Inspect frequency in hertz"><option value="">Hz</option>'+
      localPreset.filters.map(b=>'<option value="'+b.fc+'">'+b.fc+' Hz</option>').join('')+'</select>')+'</div>';
    html+=detailView(localPreset,details,jumps);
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
    const jump=hz=>{
      if(!$('eqFine').hidden)$('eqMore').click();
      $('probe').value=hz;$('probe').dispatchEvent(new Event('input'));
    };
    for(const b of el.querySelectorAll('[data-hz]'))b.onclick=()=>jump(b.dataset.hz);
    if($('eqJump'))$('eqJump').onchange=e=>{
      if(e.target.value)jump(e.target.value);
      e.target.value='';
    };
  }
  // The list reads a snapshot. A row tap only changes the on-screen preview.
  // If the bank, output, or selection changes underneath it, dismiss the list.
  const picker=document.createElement('dialog');
  picker.id='eqChooser';
  picker.setAttribute('aria-labelledby','eqChooserTitle');
  document.body.append(picker);
  const pickerKey=v=>JSON.stringify([v.state?.output,v.peq?.peqSelect,v.peq?.peq,!!v.eqAt,v.live]);
  function closePicker(){
    if(!picker.open)return false;
    picker.close();picker.replaceChildren();return true;
  }
  picker.oncancel=e=>{e.preventDefault();closePicker();};
  function choosePreset(v,rate){
    if(picker.open||!v.peq?.peq?.length)return;
    const snapshot=pickerKey(v),active=v.peq.peqSelect;
    const row=(p,i)=>{
      const m=p.invalid?null:X8EQ.response(p,rate);
      let thumb='<span class="bankThumb">'+icon('waves')+'</span>';
      if(m?.points.length){
        const y=g=>19-Math.max(-15,Math.min(15,g));
        const d=m.points.map(([hz,db])=>
          (4+62*Math.log10(hz/20)/3).toFixed(1)+' '+y(db).toFixed(1)).join('L');
        thumb='<svg class="bankThumb" viewBox="0 0 70 38" aria-hidden="true"><path d="M4 19H66" stroke="#323c42"/>'+
          '<path d="M'+d+'" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linejoin="round"/></svg>';
      }
      const sub=i===active?(v.demo?'Demo selection':v.live&&v.eqAt?'Selected on X8':'Last selection'):
        !m?.points.length?'Curve unavailable':m.peakDb>.05?'Clipping risk':'';
      return '<button data-eq-slot="'+i+'" aria-pressed="'+(i===(choice??active))+'">'+thumb+
        '<span><bdi translate="no">'+esc(presetName(p,i))+'</bdi>'+
        (sub?'<small class="'+(i===active?'current':'')+'">'+sub+'</small>':'')+'</span>'+icon('next')+'</button>';
    };
    picker.innerHTML='<div class="bankTop"><h2 id="eqChooserTitle">Change preset</h2>'+
      '<button id="closePicker">Close</button></div><p>Tap a preset to preview its curve.</p>'+
      v.peq.peq.map(row).join('');
    $('closePicker').onclick=closePicker;
    picker.onclick=e=>{
      const b=e.target.closest('[data-eq-slot]');
      if(!b||!e.isTrusted||!picker.open||tab!=='equalizer')return;
      closePicker();
      if(v!==ui.view()||snapshot!==pickerKey(v))return;
      const slot=Number(b.dataset.eqSlot);
      choice=slot===active?null:slot;
      lastRender='';equalizer(v);
      $('pick')?.focus({preventScroll:true});
    };
    picker.key=snapshot;
    picker.showModal();
    picker.scrollTop=0;
  }
  // The active row follows hardware until a specific preview is chosen.
  // A new bank or route invalidates that local choice, even if names match.
  function presetHome(v,data,presets,refresh){
    const current=data.peqSelect;
    const key=JSON.stringify([v.state.output,presets]);
    if(key!==lastList||!presets[choice]||choice===current)choice=null;
    lastList=key;
    const slot=choice??(presets[current]?current:0);
    const p=presets[slot],selected=presets[current],preview=slot!==current;
    const {hz,direct}=format(v.state.audioFormat),rate=(!hz||direct)?48000:hz;
    const result=X8EQ.response(p,rate);
    const reference=preview&&selected&&!selected.invalid?X8EQ.response(selected,rate):null;
    const ref=reference?.points.length?reference:null;
    const ready=v.demo||v.live&&v.eqAt;
    const canSelect=preview&&!v.demo&&!p.invalid&&[0,2].includes(v.state.output);
    const label=preview?'Preview only':!ready?'Last selection':v.demo?'Demo selection':'On X8';
    const name='<bdi translate="no">'+esc(presetName(p,slot))+'</bdi>';
    const pick='<button id="pick" aria-haspopup="dialog" data-slot="'+slot+'"';
    let html='<div class="eqControls">'+
      '<div class="bankHead"><span class="bankStatus '+(!ready||preview?'amber':'')+'">'+label+'</span>'+
      peqControl(v,true)+refresh+'</div>'+
      '<h2 id="eqPresetName">'+(canSelect?pick+'>'+name+icon('next')+'</button>':name)+'</h2>';
    if(preview&&selected)html+='<p id="peekSelection" class="comparison'+(ref&&result.points.length?' dashed':'')+'"><span>'+
      (v.demo?'Demo selection':ready?'On X8':'Last selection')+'</span> <bdi translate="no">'+esc(presetName(selected,current))+'</bdi></p>';
    if(direct)html+='<p class="warning">This format may bypass EQ. Showing a 48 kHz reference.</p>';
    if(!ready)html+='<p class="warning">Last preset snapshot. Refresh to check for changes.</p>';
    html+='</div><div class="eqVisual"><div class="panel eqPlot">';
    let graph;
    const rateLabel='<span class="chip">'+(rate/1000)+' kHz'+(!hz||direct?' ref.':'')+'</span>';
    let details='<div class="row"><h3>Response model</h3>'+rateLabel+'</div>';
    if(result.points.length){
      graph=chart(result,ref,v.demo?'Demo selection':'X8 selection',true);
      html+=graph.html+'<div class="tones"><span>Bass</span><span id="toneMid">Mids</span><output id="toneAt" hidden></output><span>Treble</span></div>';
      if(result.peakDb>.05)html+='<p class="clipFlag">'+icon('activity')+'<span>Clipping risk</span> <b>'+dec(result.peakDb)+'</b></p>';
      details+=stats([['Preamp',dec(result.preampDb)],['Peak',dec(result.peakDb)],['At',Math.round(result.peakHz)+' Hz']])+
        '<p class="small">'+(p.autoPre===1?'Automatic preamp is enabled. ':'')+
        'Model includes reported preamp, excludes automatic gain compensation. The actual analog response is unknown.</p>';
      if(preview&&selected&&!ref)details+='<p class="small">No reference curve for the X8 selection.</p>';
    }else{
      html+='<div class="missingCurve">'+icon('waves')+'<p>'+
        (p.invalid?'This preset could not be decoded. Select another preset.':'Curve unavailable')+'</p></div>';
      details+='<p>'+esc(result.unsupported.join('. '))+'</p>';
    }
    html+='</div><div class="eqFine panel pad" id="eqFine" tabindex="0" hidden>'+details+filterTable(p)+'</div></div>'+
      '<div class="eqFooter"><div class="bankActions">'+
      (canSelect?'<button id="selectOnX8" class="primary" aria-haspopup="dialog" '+(ready?'':'disabled')+'>Select on X8</button>':
        pick+' class="primary">'+icon('layers')+'Change preset</button>')+
      '<button id="editPicked" aria-haspopup="dialog" '+(p.invalid?'disabled':'')+'>'+icon('editCurve')+'Edit EQ</button></div>'+
      (preview&&selected?'<button id="cancelChoice">Cancel preview</button>':'')+
      '<div class="bankTools"><button id="compareTab">'+icon('waves')+'Compare EQ</button>'+
      '<button id="openLiveEq" aria-haspopup="dialog">'+icon('hp')+'Live A/B</button>'+
      '<button id="eqMore" aria-controls="eqFine" aria-expanded="false">'+icon('mix')+
      '<span>Details</span><span hidden>Curve</span></button></div></div>';
    const el=$('equalizer');
    el.innerHTML=html;
    if(graph){
      $('eqFine').querySelector('.row').after(el.querySelector('.inspect'));
      graph.bind();
    }
    $('pick').onclick=e=>{if(e.isTrusted)choosePreset(v,rate);};
    if($('cancelChoice'))$('cancelChoice').onclick=()=>{choice=null;lastRender='';equalizer(v);};
    const output=v.state.output;
    const currentRow=e=>e.isTrusted&&tab==='equalizer'&&v===ui.view()&&output===v.state.output&&
      current===v.peq?.peqSelect&&JSON.stringify(p)===JSON.stringify(v.peq?.peq?.[slot]);
    editPicked=e=>{
      if(!currentRow(e))return;
      if(!preview)workbench.open();
      else workbench.open({preset:p,device:output===0?'lyd5':output===2?'t5':null,saved:true});
    };
    $('editPicked').onclick=editPicked;
    if($('selectOnX8'))$('selectOnX8').onclick=e=>{
      if(currentRow(e)&&v.live&&v.eqAt)setupEQ.open({preset:p,device:output===0?'lyd5':'t5',saved:true});
    };
  }
  function equalizer(v){
    const data=v.peq,el=$('equalizer'),presets=data?.peq||[];
    const id=JSON.stringify([data,v.live,v.eqError,!!v.eqAt,v.state.audioFormat,v.state.peqEnable,v.state.output,
      v.state.version,v.state.dsp_enable,v.state.audio_enable,v.peqAction,choice,compare]);
    if(picker.open&&picker.key!==pickerKey(v))closePicker();
    // A background refresh must not replace the focused frequency field
    // when the plotted bank is unchanged. Update only the action guards.
    if(id===lastRender){
      if($('readEq'))$('readEq').disabled=!v.live||v.eqLoading||changing(v);
      if($('enablePeq'))$('enablePeq').disabled=!ui.canEnablePeq();
      return;
    }
    lastRender=id;
    // Keep details in the same footprint as the graph, including across status refreshes.
    const view=compare.open?'compare':presets.length?'bank':'loading';
    const expanded=el.dataset.view===view&&$('eqFine')&&!$('eqFine').hidden;
    const scroll=expanded?$('eqFine').scrollTop:0;
    el.dataset.view=view;
    const detailView=(p,body,jumps='')=>{
      const count=p.filters?.length||0;
      return '<div class="eqFine" id="eqFine" tabindex="0" hidden>'+body+filterTable(p)+'</div></div>'+
        '<div class="eqFooter">'+jumps+'<button id="eqMore" aria-controls="eqFine" aria-expanded="false">'+
        icon('mix')+'<span>Filter bank · '+count+'</span><span hidden>Response model</span>'+icon('next')+'</button></div>';
    };
    const refresh=v.demo?'':'<button id="readEq" class="gold" aria-label="Refresh presets" '+
      (!v.live||v.eqLoading||changing(v)?'disabled':'')+'>'+icon('refresh')+'</button>';
    if(compare.open||!data||!presets.length){
      const header='<div class="eqControls"><h2>Parametric EQ</h2><div class="eqHead">'+
        '<div class="pair views"><button id="bankTab" aria-pressed="'+(!compare.open)+'">'+(v.demo?'Demo':'X8')+' presets</button><button id="compareTab" aria-pressed="'+compare.open+'">Compare EQ</button></div>'+
        '<button id="openLiveEq" aria-haspopup="dialog">Live A/B</button>'+refresh+'</div>';
      if(compare.open)renderCompare(v,el,header,detailView);
      else el.innerHTML=header+'</div><div class="panel pad"><h3>'+(v.eqError?'Couldn’t load EQ':!v.live&&!v.demo?'Waiting for X8':data?'No presets reported':'Reading presets…')+
        '</h3><p>'+esc(v.eqError||'Previewing EQ leaves all X8 settings unchanged.')+'</p></div>';
    }else presetHome(v,data,presets,refresh);
    if($('eqMore')){
      const more=$('eqMore'),fine=$('eqFine'),labels=more.querySelectorAll('span');
      const detail=show=>{
        fine.hidden=!show;
        fine.parentElement.classList.toggle('showDetails',show);
        more.setAttribute('aria-expanded',String(show));
        labels[0].hidden=show;labels[1].hidden=!show;
      };
      more.onclick=()=>detail(fine.hidden);
      if(expanded){detail(true);fine.scrollTop=scroll;}
    }
    if($('bankTab'))$('bankTab').onclick=()=>{compare.open=false;lastRender='';equalizer(v);};
    $('compareTab').onclick=()=>{compare.open=true;lastRender='';equalizer(v);};
    if($('enablePeq'))$('enablePeq').onclick=e=>{
      if(!e.isTrusted||tab!=='equalizer'||!$('tools').hidden||!$('shade').hidden)return;
      if(!ui.enablePeq())ui.refresh();
    };
    $('openLiveEq').onclick=e=>{
      if(!e.isTrusted)return;
      const p=compare.open&&(local[compare.profile]||draftPreset);
      liveEq.open(p?{preset:p,device:p.name.startsWith('T5 ')?'t5':'lyd5'}:null,compare.open?null:choice);
    };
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
  let lastCheck,eventView='check',eventOffset=0;
  function paintCheck(v){
    const d=v.diagnostic, box=$('check'), connected=!!v.state;
    box.hidden=v.demo||(connected?tab!=='events'||eventView!=='check':!d);
    if(box.hidden){if(!d)lastCheck=null;return;}
    const parent=connected?$('connected'):$('failedCheck');
    if(box.parentElement!==parent)parent.insertBefore(box,connected?$('events'):null);
    const key=JSON.stringify([connected,d,v.peqAction,v.volumeAction,v.controlAction]);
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
    $('runCheck').disabled=!!d?.running||changing(v)||v.volumeAction==='sending'||v.controlAction==='sending';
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
  const batch=4;
  const switches=document.querySelectorAll('[data-event-view]');
  for(const b of switches)b.onclick=()=>{
    eventView=b.dataset.eventView;eventOffset=0;paint(ui.view(),'view');
  };
  $('newer').onclick=()=>{eventOffset=Math.max(0,eventOffset-batch);activity(ui.view());};
  $('older').onclick=()=>{eventOffset+=batch;activity(ui.view());};
  // Read only process-local timing summaries. Drop partial or unexpected data.
  function dialTiming(v){
    if(v.demo)return null;
    try{
      const m=JSON.parse(window.X8?.getVolumeTiming?.());
      if(Number.isInteger(m?.count)&&m.count>=1&&m.count<=64&&
        ['median','p95','preflight','write','confirm'].every(k=>Number.isInteger(m[k])&&m[k]>=0&&m[k]<=99999)&&
        m.median<=m.p95)return m;
    }catch(_){}
    return null;
  }
  function audioHeader(glyph,title,tag){
    return '<div class="row"><h3>'+icon(glyph)+title+'</h3>'+tag+'</div>';
  }
  function audioEmpty(text){return '<p class="audioEmpty">'+text+'</p>';}
  const eqTiming=document.createElement('dialog');
  eqTiming.id='eqTiming';
  eqTiming.setAttribute('translate','no');
  eqTiming.setAttribute('aria-labelledby','eqTimingTitle');
  document.body.append(eqTiming);
  eqTiming.onclose=()=>{
    eqTiming.replaceChildren();
    $('openEqTiming')?.focus({preventScroll:true});
  };
  function showEqTiming(){
    const m=ui.eqTiming();
    if(!m||eqTiming.open)return;
    const t=(en,tr)=>window.X8Locale.get()==='tr'?tr:en;
    const cell=n=>n===null?'—':n;
    const rows=[
      ['total',t('Release → reply','Bırakma → yanıt')],
      ['release',t('Release → send','Bırakma → istek')],
      ['roundTrip',t('Send → reply','İstek → yanıt')],
      ['preflight',t('Preflight','Ön kontrol')],
      ['write',t('Write → ACK','Yazma → onay')],
      ['readback',t('Readback','Geri okuma')]];
    const counters=[
      ['lost',t('Lost replies','Kayıp yanıt')],
      ['timeout',t('Timeouts','Zaman aşımı')],
      ['mismatch',t('Mismatches','Uyuşmazlık')],
      ['interrupted',t('Interrupted','Kesinti')]];
    const peak=Math.max(...rows.map(([key])=>m[key].p95),1);
    const data=rows.map(([key,name])=>{
      const r=m[key];
      return '<tr data-eq-time="'+key+'"><th scope="row">'+name+
        '<span aria-hidden="true" style="width:'+100*r.p95/peak+'%"></span></th><td>'+r.count+
        '</td><td>'+cell(r.median)+'</td><td>'+cell(r.p95)+'</td></tr>';
    }).join('');
    eqTiming.innerHTML='<div class="row"><h2 id="eqTimingTitle">'+t('Live EQ timing','Canlı EQ süreleri')+'</h2>'+
      '<button id="closeEqTiming">'+t('Done','Bitti')+'</button></div>'+
      (m.count?'<div class="eqTimeCount">'+m.ok+' / '+m.count+' '+t('confirmed','doğrulandı')+
      '<span>'+t('Last '+m.limit+' requests','Son '+m.limit+' istek')+'</span></div>'+
      '<table><thead><tr><th scope="col">'+t('Stage · ms','Aşama · ms')+'</th><th scope="col">n</th>'+
      '<th scope="col">'+t('Median','Medyan')+'</th><th scope="col">P95</th></tr></thead><tbody>'+data+
      '</tbody></table><div class="eqTimeFlags">'+counters.map(([key,name])=>
        '<div>'+name+'<b class="'+(m[key]?'warning':'')+'">'+m[key]+'</b></div>').join('')+'</div>'+
      '<p>'+t('Times include successful previews and restores. Release rows use touch edits only. One failure may count in several categories.',
        'Süreler başarılı önizlemeleri ve geri yüklemeleri içerir. Bırakma satırları yalnızca dokunmatik düzenlemeler içindir. Bir hata birkaç kez sayılabilir.')+'</p>':
        '<p>'+t('Preview or restore a curve in EQ Studio to see the results here.',
          'Süreleri görmek için EQ Studio’da bir eğriyi dinle veya kayıtlı eğriye dön.')+'</p>')+
      '<p>'+t('These times measure X8 control. Audible delay needs a separate recording.',
        'Bu süreler X8 kontrolünü ölçer. Duyulan gecikme için ayrı kayıt gerekir.')+'</p>';
    $('closeEqTiming').onclick=()=>eqTiming.close();
    eqTiming.showModal();
  }
  function audioReport(v){
    const t=(en,turkish)=>window.X8Locale.get()==='tr'?turkish:en;
    const timing=dialTiming(v);
    let times=audioEmpty(v.demo?t('Available on a connected X8.','X8 bağlandığında gösterilir.'):
      t('Turn the dial on Overview to measure each confirmed step.','Onaylanan adımları ölçmek için Genel ekranında ses düğmesini çevir.'));
    if(timing){
      const ms=n=>n+' ms';
      const stages=[[t('Read','Oku'),timing.preflight],[t('Write','Yaz'),timing.write],[t('Verify','Doğrula'),timing.confirm]];
      times='<div class="audioTotals"><span>'+t('Median','Medyan')+' <b>'+ms(timing.median)+'</b></span>'+
        '<span>P95 <b>'+ms(timing.p95)+'</b></span></div>'+
        '<div class="audioRail" aria-hidden="true">'+stages.map(([,n])=>'<i style="flex:'+n+'"></i>').join('')+'</div>'+
        '<div class="audioStages">'+stages.map(([label,n])=>'<div><span>'+label+'</span><b>'+ms(n)+'</b></div>').join('')+'</div>';
    }
    const tag=timing?'<span class="chip">'+timing.count+t(timing.count===1?' step':' steps',' adım')+'</span>':'';
    const eqButton=v.demo?'':'<button id="openEqTiming" aria-haspopup="dialog">'+
      t('Live EQ','Canlı EQ')+icon('next')+'</button>';
    return '<div class="panel pad audioCard" id="dialTiming" translate="no">'+
      audioHeader('dial',t('Dial timing','Düğme gecikmesi'),tag+eqButton)+times+'</div>'+
      '<div class="panel pad audioCard" id="dspSummary" translate="no">'+processing(v)+'</div>';
  }
  // Shared by Overview and Activity. Only Activity queries the dial timings.
  function processing(v){
    const tr=window.X8Locale.get()==='tr',t=(en,turkish)=>tr?turkish:en;
    const a=v.state;
    const title=t('Processing','Ses işleme');
    if(!v.demo&&!v.live)return audioHeader('mix',title,'')+
      audioEmpty(t('Waiting for the X8.','X8 bekleniyor.'));
    const unknown='—',on=t('On','Açık'),off=t('Off','Kapalı');
    const db=n=>Number.isInteger(n)?(n<0?'−':n>0?'+':'')+String(Math.abs(n)/10).replace('.',tr?',':'.')+' dB':unknown;
    // Luxsin specifies −40…0 without a unit for the loudness threshold.
    const threshold=Number.isInteger(a.loudness_threshold_gain)?String(a.loudness_threshold_gain).replace('-','−'):unknown;
    const state=(flag,n)=>flag===0?off:flag!==1?unknown:Number.isInteger(n)?String(n):on;
    const bypass=format(a.audioFormat).direct||a.dsp_enable===0||a.audio_enable===0;
    const badge=bypass?t('Check bypass','Bypass kontrolü'):
      'PEQ '+state(a.peqEnable);
    const tag='<span class="chip '+(bypass?'warning':a.peqEnable===1?'ok':'')+'">'+badge+'</span>';
    const band=(name,enabled,labels,levels)=>'<div class="audioBand'+(enabled===1?'':' mutedBand')+'"><div class="row"><b>'+name+'</b>'+
      '<span class="'+(enabled===1?'bandOn':'')+'">'+state(enabled)+'</span></div>'+
      labels.map((label,i)=>'<div class="row"><span>'+label+'</span><b>'+levels[i]+'</b></div>').join('')+'</div>';
    const bass=t('Bass','Bas'),treble=t('Treble','Tiz');
    const controls=[
      [t('Width','Genişlik'),state(a.width_enable,a.width_value)],
      ['Crossfeed',state(a.crossfeed_enable,a.crossfeed_value)],
      [t('Effect','Efekt'),state(a.effect_enable,a.effect_value)],
      [t('Scene','Sahne'),state(a.scene_enable,a.scene_value)]
    ];
    const dsp='<div class="audioBands">'+
      band(t('Tone','Ton'),a.color_enable,[bass,t('Mid','Orta'),treble],
        [db(a.color_bass_gain),db(a.color_mid_gain),db(a.color_treble_gain)])+
      band('Loudness',a.loudness_enable,[bass,t('Threshold','Eşik'),treble],
        [db(a.loudness_bass_gain),threshold,db(a.loudness_treble_gain)])+
      '</div><div class="audioUnits"><span>'+t('Threshold · raw','Eşik · ham değer')+'</span><span>'+
      t('Balance','Denge')+' '+db(a.balance)+'</span></div>'+
      '<div class="audioFX">'+controls.map(([label,value])=>'<div><span>'+label+'</span><b'+(value.length>7?' class="longIndex"':'')+'>'+value+'</b></div>').join('')+'</div>';
    return audioHeader('mix',title,tag)+dsp;
  }
  function activity(v){
    const a=v.state;
    for(const b of switches){
      b.hidden=v.demo&&b.dataset.eventView==='check';
      if(b.dataset.eventView==='audio')b.textContent=window.X8Locale.get()==='tr'?'Ses':'Audio';
      b.setAttribute('aria-pressed',String(eventView===b.dataset.eventView));
    }
    $('historyPages').hidden=eventView!=='history';
    if(eventView==='audio'){
      const html=audioReport(v);
      if($('events').innerHTML!==html){
        $('events').innerHTML=html;
        if($('openEqTiming'))$('openEqTiming').onclick=showEqTiming;
      }
      return;
    }
    const count=v.events.length;
    const hardwareStep=['0.5 dB','1 dB','2 dB','3 dB'][a.soundStep];
    const passthrough=['Off','0 dB','−12 dB'][a.dacVolumeDirect];
    eventOffset=Math.max(0,Math.min(eventOffset,Math.floor((count-1)/batch)*batch));
    $('newer').disabled=!eventOffset;$('older').disabled=eventOffset+batch>=count;
    $('eventPage').textContent=(1+eventOffset/batch)+' / '+Math.max(1,Math.ceil(count/batch));
    $('events').innerHTML='<div class="eventStats panel pad"><div class="row deviceTitle"><h2>Device activity</h2>'+(eventView==='values'?deviceTools.button():'')+'</div>'+stats([['Counter',a.msgCount],['Reads',v.checks],['Last read',v.latency===null?'—':v.latency+' ms']])+'</div>'+
      '<div class="panel pad eventReport" '+(eventView==='values'?'':'hidden')+'><h3>Reported values</h3>'+list([['Firmware ID',v.demo?'Sample':a.version],['Screen brightness index',a.screenLight],['Headphone gain index',a.dacGain],['Pre-out passthrough',passthrough],['X8 knob step',hardwareStep],['PCM filter index',a.pcm],['Dynamic range mode',yes(a.dreMode)],['Full snapshot',v.demo?'Sample':age(v.observed)]])+'</div>'+
      '<div class="historyCard panel pad" '+(eventView==='history'?'':'hidden')+'><h3>Session history</h3>'+
      v.events.slice(eventOffset,eventOffset+batch).map(e=>'<div class="event"><time>'+new Date(e.time).toTimeString().slice(0,8)+'</time><strong>'+esc(e.message)+'</strong></div>').join('')+'</div>';
  }
  function switchTab(next){
    closePicker();
    if(next!=='dashboard')visualizer.undock();
    dial.cancel();
    if(next==='studio'){
      $('equalizer').textContent='';
      studio.show(ui.view());
    }else studio.hide();
    tab=next;lastRender='';
    $('eventChooser').hidden=tab!=='events';$('historyPages').hidden=true;
    if(tab==='events'){eventView=ui.view().demo?'history':'check';eventOffset=0;}
    document.body.dataset.screen=tab;
    $('studioNav').hidden=next!=='equalizer'&&next!=='studio';
    $('studioPresets').setAttribute('aria-pressed',String(next==='equalizer'));
    $('dashTools').hidden=next!=='dashboard';
    $('connected').classList.toggle('studioTab',next==='studio');
    document.querySelectorAll('[data-tab]').forEach(b=>{
      const own=b.dataset.tab===next;
      const selected=own||b.dataset.tab==='equalizer'&&next==='studio';
      b.classList.toggle('active',selected);$(b.dataset.tab).hidden=!own;
      if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    });
    ui.eq(tab==='equalizer'||tab==='studio');paint(ui.view(),'tab');scrollTo(0,0);
  }
  function paint(v,kind){
    if(eqTiming.open&&(!v.state||v.demo||kind==='pause'))eqTiming.close();
    quick.update(v,kind);
    liveEq.update(v,kind);
    controls.update(v,kind);
    modes.update(v,kind);
    presets.update(v,kind);
    setupEQ.update(v,kind);
    workbench.update(v,kind);
    if(!v.state||kind==='pause')visualizer.undock();
    visualizer.syncStatus();
    levels.sync(v);
    const seen=!!v.state,waiting=!seen&&v.connected&&v.busy,wasWelcome=!$('welcome').hidden;
    if(!seen)$('studioNav').hidden=true;
    $('welcome').hidden=seen;$('connected').hidden=$('tabs').hidden=!seen;
    $('connect').disabled=waiting;$('host').disabled=waiting;
    $('openStudio').disabled=waiting;
    $('connect').textContent=waiting?'Checking X8…':'Connect';
    $('error').textContent=v.reason;
    links.update(v,kind);
    deviceTools.update(v,kind);
    $('status').className=v.demo?'demo':v.live?'live':seen?'stale':'';
    $('status').querySelector('span').textContent=v.demo?'Demo':v.live?'Live':seen?'Stale':waiting?'Connecting':'Offline';
    $('status').disabled=!seen;
    paintCheck(v);
    if(!seen){closePicker();delete document.body.dataset.screen;dial.cancel();overview.reset();$('shade').hidden=true;$('studio').hidden=true;studio.hide();for(const id of ['dashboard','events','equalizer','banner','detail'])$(id).textContent='';choice=null;lastList=lastRender='';compare=newComparison();return;}
    if(wasWelcome){switchTab('dashboard');return;}
    $('banner').classList.toggle('demoStrip',v.demo);
    const lostNow=!v.demo&&!v.live;
    $('banner').classList.toggle('lost',lostNow);
    if(lostNow){
      // Actionable loss banner: retry at once, or look for a moved X8 after repeated misses.
      const finder=v.misses>=3&&links.canSearch();
      if($('banner').dataset.find!==String(finder)||!$('bannerRetry')){
        $('banner').dataset.find=String(finder);
        $('banner').innerHTML='<span id="bannerText"></span><span class="bannerActions"><button id="bannerRetry">'+icon('refresh')+
          '<span>Retry</span></button>'+(finder?'<button id="bannerFind">'+icon('wifi')+'<span>Find X8</span></button>':'')+'</span>';
        $('bannerRetry').onclick=e=>{if(e.isTrusted)ui.refresh();};
        if(finder)$('bannerFind').onclick=e=>{if(!e.isTrusted)return;ui.stop();scrollTo(0,0);links.search();};
      }
      // Keep it short: the dashboard must still fit on one screen.
      const first=s=>s.split('. ')[0].replace(/\.$/,'')+'.';
      $('bannerText').dataset.reason=v.reason;
      $('bannerText').textContent='Last known state · '+age(v.observed)+'. '+first(v.reason)+
        (finder?' The address may have changed.':' Retrying automatically.');
      $('bannerRetry').disabled=!!v.busy;
    }else{
      delete $('banner').dataset.find;
      $('banner').textContent=v.demo?'Sample data · No X8 connected':
        v.previewActive?'A preview may be active. EQ Studio → Live A/B → Hear A':'';
    }
    $('detail').textContent=v.demo?'Demo uses fictional device data. No X8 is connected.':
      'Luxsin X8 · '+v.ip+'\nLast snapshot '+age(v.observed)+'\nUse only on trusted networks. Volume, modes, PEQ and Controls can change X8 settings.';
    $('retry').hidden=v.demo;
    $('openLockDial').hidden=v.demo||!v.connected||typeof window.X8?.openLockDial!=='function';
    $('openLockDial').disabled=!(ui.canStepVolume(-1)||ui.canStepVolume(1));
    $('stop').textContent=v.demo?'Exit demo':'Disconnect';
    if(tab==='dashboard'){overview.render(v);dial.sync();levels.sync(v);}
    if(!$('shade').hidden)overview.detail(v);
    if(tab==='equalizer')equalizer(v);
    if(tab==='studio')studio.sync(v);
    if(tab==='events')activity(v);
  }
  function hide(){
    $('shade').hidden=true;
    if(!$('status').disabled)$('status').focus({preventScroll:true});
  }
  const tools=window.X8Soundware({$,esc,icon,ui,levels,compareProfile(index){
    compare=newComparison();compare.profile=index;compare.open=true;switchTab('equalizer');
  }});
  window.x8Back=()=>{
    if(eqTiming.open){eqTiming.close();return true;}
    if(window.X8Rack?.isOpen()){window.X8Rack.back();return true;}
    if(closePicker())return true;
    if(tutorial.back()||setupEQ.close()||workbench.back())return true;
    if(quick.close())return true;
    if(links.back()||deviceTools.close())return true;
    if(liveEq.back()||controls.close()||modes.close()||presets.close()||visualizer.back()||levels.close()||library.back()||tools.close())return true;
    if(!$('shade').hidden){hide();return true;}
    if(tab==='equalizer'&&$('eqMore')?.getAttribute('aria-expanded')==='true'){$('eqMore').click();return true;}
    if(!$('studio').hidden){
      if(studio.back?.())return true;
      if(!ui.view().state){$('studioBack').click();return true;}
    }
    if(ui.view().state&&tab!=='dashboard'){switchTab('dashboard');return true;}
    return false;
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&window.x8Back())e.preventDefault();
    if(e.key==='Tab'&&!$('levelTool').hidden){
      const items=Array.from($('levelTool').querySelectorAll('button:enabled,summary,input:enabled')).filter(el=>el.getClientRects().length);
      const first=items[0],last=items[items.length-1];
      if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault();}
      else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}
    }
    if(e.key==='Tab'&&!$('shade').hidden){
      const first=$('close'),last=$('stop');
      if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault();}
      else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}
    }
  });
  const deviceTools=window.X8DeviceTools({$,ui,icon,esc});
  const controls=window.X8Controls({$,ui,icon,format});
  const quick=window.X8QuickProcessing({$,ui,icon,format,details:processing,
    controls(){dial.cancel();controls.open('audio');}});
  const liveEq=window.X8LiveEq({$,ui,icon,esc,collection});
  const setupEQ=window.X8EqSetup({$,ui,icon});
  const tutorial=window.X8Tutorial({icon});
  const workbench=window.X8Workbench({$,ui,icon,esc,collection,setup:setupEQ.open,tutorial:tutorial.open});
  const modes=window.X8Modes({$,ui,icon,format,
    guide(draft){
      setupEQ.open(draft,()=>modes.open());
    },
    bank(){choice=null;compare.open=false;switchTab('equalizer');}
  });
  const presets=window.X8Presets({$,ui,icon,modes:()=>modes.open()});
  const studio=window.X8Studio({
    setup:setupEQ.open,audition:liveEq.open,editCurve:workbench.open,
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
  const library=window.X8Library({$,esc,icon,collection,ui,studio,editCurve:workbench.open,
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
  $('status').onclick=()=>{paint(ui.view(),'age');overview.detail(ui.view());$('shade').hidden=false;$('close').focus();};
  $('close').onclick=hide;$('shade').onclick=e=>{if(e.target===$('shade'))hide();};
  $('stop').onclick=()=>{hide();ui.stop();scrollTo(0,0);};
  $('retry').onclick=()=>{hide();ui.refresh();};
  $('openLockDial').onclick=e=>{
    const v=ui.view();
    if(!e.isTrusted||$('shade').hidden||v.demo||!v.live||typeof window.X8?.openLockDial!=='function'||
       !(ui.canStepVolume(-1)||ui.canStepVolume(1)))return;
    const {version,input,output,volume,msgCount,soundStep,dacGain,dacVolumeDirect}=v.state;
    dial.cancel();hide();
    // Android confirms this one session while the phone is unlocked.
    window.X8.openLockDial(JSON.stringify({version,input,output,volume,msgCount,soundStep,dacGain,dacVolumeDirect}));
  };
  const links=window.X8Connection({$,ui,esc,icon});
  // The widget can request navigation only. Preserve any open review or
  // recovery session. A cold launch uses normal saved-device verification.
  window.x8WidgetDial=()=>{
    const v=ui.view();
    if(!v.state||v.demo||v.previewActive||document.querySelector('dialog[open],[role="dialog"]:not([hidden]):not(#sheet)')||
       !$('shade').hidden)return;
    if(tab!=='dashboard')switchTab('dashboard');
    $('volumeDial')?.focus({preventScroll:true});
  };
  $('demo').onclick=()=>ui.connect('',true);
  $('openLevel').onclick=()=>levels.open();
  $('openRack').onclick=openRack;
  $('openVis').onclick=()=>visualizer.open();
  $('openLab').onclick=$('navLab').onclick=()=>{if(window.X8)window.X8.openSimulator();else location.href='simulator.html';};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  $('studioPresets').onclick=()=>{compare.open=false;switchTab('equalizer');};
  $('studioEdit').onclick=e=>{
    if(!e.isTrusted||$('studioNav').hidden)return;
    if(tab==='studio')studio.editCurrent();
    else if(tab==='equalizer'&&!compare.open&&$('editPicked')&&!$('editPicked').disabled)
      editPicked(e);
    else workbench.open();
  };
  window.onMonitorChange=paint;
  setInterval(()=>{const v=ui.view();if(v.live&&tab==='dashboard'&&$('levelTool').hidden)levels.sync(v);if(v.state&&!v.demo&&(!v.live||!$('shade').hidden||tab==='events'))paint(v,'age');},1000);
  paint(ui.view(),'start');
})();
