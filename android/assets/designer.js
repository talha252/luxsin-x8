// A closed recipe is the only interchange format. External assistants may select
// voicing goals, never device operations, raw biquads, URLs, gain or preamp values.
(function (host) {
  'use strict';
  const names={t5:'Beyerdynamic T5 (3rd gen)',lyd5:'Dynaudio LYD 5'};
  const labels={
    bass_down:'Less bass masking', bass_up:'Deeper bass',
    vocal_up:'Clearer vocals', vocal_down:'Softer presence',
    warmth_up:'More warmth', warmth_down:'Less low-mid haze',
    treble_down:'Softer treble', treble_up:'More air',
    sibilance_down:'Softer S sounds', punch_up:'More punch'
  };
  const conflicts=[['bass_up','bass_down'],['vocal_up','vocal_down'],
    ['warmth_up','warmth_down'],['treble_up','treble_down'],['treble_up','sibilance_down']];
  const scale=[0,.55,1,1.25];
  const round=n=>Math.sign(n)*Math.round(Math.abs(n)*10)/10;
  const ordinary=(x,key)=>Object.prototype.hasOwnProperty.call(x,key);
  function validate(device,intents,intensity){
    if(typeof device!=='string'||!ordinary(names,device)||!Number.isInteger(intensity)||intensity<1||intensity>3||
       !Array.isArray(intents)||!intents.length||intents.length>4||
       new Set(intents).size!==intents.length||
       intents.some(k=>typeof k!=='string'||!ordinary(labels,k)))throw Error('invalid');
    if(conflicts.some(pair=>pair.every(x=>intents.includes(x))))throw Error('conflict');
  }
  function batchText(preset){
    const fill=[31,63,125,250,500,1000,2000,4000,8000,16000];
    const filters=preset.filters.slice();
    for(const fc of fill)if(filters.length<10&&!filters.some(f=>f.fc===fc))filters.push({fc,gain:0,q:1});
    return ['Preamp:'+preset.preamp+'dB',...filters.map((f,i)=>
      'Filter '+(i+1)+': ON PEAK Fc '+f.fc+' Hz Gain '+f.gain+' dB Q '+f.q)].join('\n');
  }
  function create(device,intents,intensity=2){
    validate(device,intents,intensity);
    const t=device==='t5';
    // Reuse the original vocal tuning as independent, additive components.
    // The two supplemental endpoints are preference suggestions, not room data.
    const vocal=host.X8Profiles[t?0:3].filters;
    const band=(fc,gain,q)=>({type:'PEAKING',fc,gain,q});
    const basis={
      bass_down:[vocal[0]],vocal_up:vocal.slice(1),
      bass_up:[band(t?65:85,t?2:1,.9)],punch_up:[band(t?95:105,t?1.8:1,1.15)],
      vocal_down:[band(t?2400:2200,t?-2:-1,1)],
      warmth_up:[band(t?310:280,t?1.5:1,.85)],
      warmth_down:[band(t?340:320,t?-2:-1.3,1)],
      treble_up:[band(10500,t?1.5:1,.85)],treble_down:[band(8200,t?-2:-1.5,.8)],
      sibilance_down:[band(t?6700:6200,t?-2.5:-1.5,2)]
    };
    const filters=intents.flatMap(key=>basis[key]).map(f=>band(f.fc,
      round(Math.max(-5,Math.min(t?4:1.5,f.gain*scale[intensity]))),f.q)).sort((a,b)=>a.fc-b.fc);
    // The sum of positive PEAK gains bounds any steady-state boost for
    // these prototypes. Keep one additional dB and round attenuation up.
    const positiveTenths=filters.reduce((s,f)=>s+Math.max(0,Math.round(f.gain*10)),0);
    const preamp=-Math.ceil(positiveTenths/10)-1;
    const preset={name:(t?'T5':'LYD 5')+' · AI EQ',preamp,filters};
    const preview=host.X8EQ.response(preset,48000);
    if(!preview.points.length||!Number.isFinite(preview.peakDb)||preview.peakDb>-.999||preamp< -15)
      throw Error('model');
    const peakDb=Math.ceil(preview.peakDb*100)/100;
    return {preset,batch:batchText(preset),recipe:['X8EQ1',device,intensity,...intents].join(' '),
      peakDb,headroomDb:-peakDb,device,intensity,intents:[...intents]};
  }
  function parse(value){
    if(typeof value!=='string'||value.length>160||!/^X8EQ1 (t5|lyd5) [123]( [a-z_]+){1,4}$/.test(value.trim()))throw Error('invalid');
    const [,device,level,...intents]=value.trim().split(' ');
    return create(device,intents,Number(level));
  }
  function prompt(device,request,intensity){
    validate(device,['vocal_up'],intensity);
    if(typeof request!=='string'||!request.trim()||request.length>320)throw Error('unknown');
    return [
      'Create a standalone listening EQ for my '+names[device]+'. No device commands or measurements.',
      'If available, use x8_design_eq through MCP. Otherwise select the closest supported goals yourself.',
      'Reply with exactly one plain line in this format, replacing GOALS with 1 to 4 space-separated goal IDs.',
      'X8EQ1 '+device+' '+intensity+' GOALS',
      'Allowed IDs: '+Object.keys(labels).join(', ')+'.',
      'Avoid opposite goals and treble_up with sibilance_down. If unclear, ask for clarification instead.',
      'My request: '+request.trim()
    ].join('\n');
  }
  // Standalone, model-specific recipes. Keep the original six comparison IDs stable.
  const listening=Object.freeze({
    speech:Object.freeze({lyd5:'X8EQ1 lyd5 2 bass_down warmth_down vocal_up',t5:'X8EQ1 t5 2 bass_down vocal_up sibilance_down'}),
    stadium:Object.freeze({lyd5:'X8EQ1 lyd5 2 punch_up warmth_up treble_up',t5:'X8EQ1 t5 1 warmth_up treble_up'}),
    music:Object.freeze({lyd5:'X8EQ1 lyd5 1 bass_down vocal_up',t5:'X8EQ1 t5 1 bass_down vocal_up'})
  });
  host.X8Designer=Object.freeze({create,parse,prompt,listening,names:Object.freeze(names),labels:Object.freeze(labels)});
})(window);
