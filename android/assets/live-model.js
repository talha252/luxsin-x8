// Pure readback and demo rules for the X8 PEQ bank. The native transport
// independently checks the route, the counter and every outbound curve.
(function () {
  'use strict';
  const kinds=['LOW_PASS','HIGH_PASS','BAND_PASS','NOTCH','PEAKING','LOW_SHELF',
    'HIGH_SHELF','ALL_PASS','LPF_1ST','HPF_1ST','BYPASS'];
  const metadata=['brand','model','form','target'];
  const fields=['name','preamp','autoPre','canDel',...metadata];
  const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const index=(i,length)=>Number.isInteger(i)&&i>=0&&i<length;
  const flag=n=>n===0||n===1;
  const key=name=>name.normalize('NFKC').trim().toUpperCase().toLowerCase();
  const validName=name=>typeof name==='string'&&name.length<=80&&key(name)!==''&&
    !/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(name);

  function type(value){
    if(typeof value!=='string')return index(value,kinds.length)?value:-1;
    const s=value.trim().toUpperCase();
    return /^(?:[0-9]|10)$/.test(s)?Number(s):kinds.indexOf(s);
  }

  function pcmRate(state){
    const raw=state?.audioFormat;
    if(typeof raw!=='string'||raw.length>128)return 0;
    const format=raw.trim();
    if(!/^PCM\b/i.test(format)||/\bDSD/i.test(format))return 0;
    const rates=/\b(\d{1,6}(?:[.,]\d+)?)\s*(k?)hz\b/ig;
    const match=rates.exec(format);
    if(!match||rates.test(format))return 0;
    const hz=Number(match[1].replace(',','.'))*(match[2]?1000:1);
    return Number.isInteger(hz)&&inRange(hz,8000,768000)?hz:0;
  }

  // Higher rates can be displayed but must never authorize an audition.
  function rate(state){
    const hz=pcmRate(state);
    return hz<=192000?hz:0;
  }

  function playable(state,preset){
    const hz=rate(state);
    if(!hz||state.audio_enable!==1||state.dsp_enable!==1||state.peqEnable!==1||
        preset?.invalid||!Array.isArray(preset?.filters)||preset.filters.length>10)return false;
    for(const band of preset.filters){
      const id=type(band?.type);
      if(id<0||id!==10&&(!inRange(band.fc,20,20000)||band.fc>=hz/2))return false;
    }
    return true;
  }

  function validPreset(p){
    if(!validName(p?.name)||!flag(p.autoPre)||!flag(p.canDel)||!inRange(p.preamp,-15,15)||
       !Array.isArray(p.filters)||p.filters.length>10||
       Object.keys(p).some(k=>k!=='filters'&&!fields.includes(k)))return false;
    for(const k of metadata)if(k in p&&(typeof p[k]!=='string'||p[k].length>192))return false;
    for(const f of p.filters){
      const id=type(f?.type),bypass=id===10;
      if(id<0||Object.keys(f).some(k=>!['type','fc','gain','q'].includes(k)))return false;
      if((!bypass||'fc' in f)&&!inRange(f.fc,bypass?0:20,20000))return false;
      if((!bypass||'gain' in f)&&!inRange(f.gain,-15,15))return false;
      if((!bypass||'q' in f)&&!inRange(f.q,bypass?0:.1,10))return false;
    }
    return true;
  }

  function names(bank){
    if(!Array.isArray(bank?.peq)||bank.peq.length>50||!flag(bank.peqEnable)||
       !index(bank.peqSelect,bank.peq.length))return null;
    const seen=new Set();
    for(const p of bank.peq){
      if(!validPreset(p)||seen.has(key(p.name)))return null;
      seen.add(key(p.name));
    }
    return seen;
  }

  // Compare the complete record, with order-sensitive bands and no tolerance
  // for rounded values. Only stock string and integer filter IDs are aliases.
  function sameBand(f,g){
    return !!(f&&g&&type(f.type)===type(g.type)&&f.fc===g.fc&&f.gain===g.gain&&f.q===g.q);
  }

  function same(a,b){
    return validPreset(a)&&validPreset(b)&&fields.every(k=>a[k]===b[k])&&a.filters.length===b.filters.length&&
      a.filters.every((f,i)=>sameBand(f,b.filters[i]));
  }

  function plan(e){
    const seen=names(e?.bank);
    if(!seen||e.state?.peqSelect!==e.bank.peqSelect||e.state.peqEnable!==e.bank.peqEnable)return null;
    const {op,state,bank,slot,to,preset}=e, rows=bank.peq.slice();
    let selected=bank.peqSelect,added=null;
    const current=rows[selected];
    const fresh=name=>validName(name)&&name===name.trim()&&!seen.has(key(name));
    const editable=index(slot,rows.length)&&rows[slot].canDel===1;
    const modern=Number.isInteger(state.version)&&state.version>=29;
    switch(op){
      case 'audition': {
        const b={name:current.name,autoPre:0,canDel:1,...preset};
        if(!validPreset(b)||!playable(state,current)||!playable(state,b))return null;
        break;
      }
      case 'restore':
        if(!playable(state,current))return null;
        break;
      case 'create':
        added={autoPre:0,canDel:1,...preset};
        if(rows.length===50||!validPreset(added)||!fresh(added.name))return null;
        added.canDel=1;
        break;
      case 'select':
        if(!index(slot,rows.length)||slot===selected)return null;
        selected=slot;
        break;
      case 'rename':
        if(!editable||!modern||!fresh(e.name))return null;
        rows[slot]={...rows[slot],name:e.name};
        break;
      case 'delete':
        if(!editable||slot===selected)return null;
        rows.splice(slot,1);
        selected=rows.indexOf(current);
        break;
      case 'move':
        if(!editable||!modern||!index(to,rows.length)||slot===to)return null;
        rows.splice(to,0,rows.splice(slot,1)[0]);
        selected=rows.indexOf(current);
        break;
      default:return null;
    }
    return {rows,selected,added};
  }

  function matches(e,bank){
    const expected=plan(e);
    if(!expected||!names(bank)||bank.peqEnable!==e.bank.peqEnable)return false;
    const {rows,selected,added}=expected,actual=bank.peq.slice();
    if(added){
      // A save may insert anywhere and select either the old preset or its
      // new copy. Every original record must still exist in its prior order.
      const active=actual[bank.peqSelect],i=actual.findIndex(p=>same(p,added));
      if(i<0||(!same(active,added)&&!same(active,rows[selected])))return false;
      actual.splice(i,1);
    }else if(bank.peqSelect!==selected)return false;
    return rows.length===actual.length&&rows.every((p,i)=>same(p,actual[i]));
  }

  function simulate(e){
    const expected=plan(e);
    if(!expected)return null;
    const count=e.bank.msgCount;
    if(!Number.isInteger(count)||!inRange(count,-2147483648,4294967295)||count!==e.state.msgCount)return null;
    const {rows,selected,added}=expected;
    if(added)rows.push(added);
    const update={msgCount:count===4294967295?0:count+1,peqSelect:selected};
    // Detach the new demo bank completely so future edits cannot modify the
    // pre-edit snapshot, even through a reference to a nested filter.
    return JSON.parse(JSON.stringify({state:{...e.state,...update},bank:{...e.bank,...update,peq:rows}}));
  }

  // Resolve by curve on every fresh bank. A saved preset chosen explicitly
  // must still be the same record, even if another slot has the same sound.
  function target(bank,draft){
    const seen=names(bank);
    if(!seen)return null;
    const rows=bank.peq,p=draft.preset;
    if(draft.saved){
      const slot=rows.findIndex(row=>same(row,p));
      return slot<0?null:{slot,preset:rows[slot]};
    }
    // A deliberate flat edit may still carry a manual preamp. Never reuse
    // a different trim or auto-preamp slot just because both curves are flat.
    const hits=window.X8ModeSlots(p,rows,draft.editor===true);
    if(hits.length){
      const slot=hits.includes(bank.peqSelect)?bank.peqSelect:hits[0];
      return {slot,preset:rows[slot]};
    }
    if(!validName(p.name))return null;
    const stem=p.name.trim();
    const preset={...p,name:stem,autoPre:0,canDel:1};
    // The native manual-curve validator needs a band even at zero gain.
    if(draft.editor&&Array.isArray(p.filters)&&!p.filters.length)
      preset.filters=[{type:4,fc:1000,gain:0,q:1}];
    for(let n=2;seen.has(key(preset.name));n++){
      const suffix=' ('+n+')';
      // Don't split a supplementary Unicode character at the 80-unit limit.
      preset.name=stem.slice(0,80-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix;
    }
    return validPreset(preset)?{slot:-1,preset}:null;
  }

  window.X8LiveModel=Object.freeze({matches,simulate,pcmRate,rate,playable,target,same,sameBand});
})();
