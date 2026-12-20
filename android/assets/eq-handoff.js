// A deliberate text exchange. No clipboard, network, device or history access.
(function (w) {
  'use strict';
  const D=w.X8Designer;
  const profiles={t5:'Beyerdynamic T5 (3rd gen)',lyd5:'Dynaudio LYD 5'};
  const types={4:'PEAK',5:'LOW_SHELF',6:'HIGH_SHELF'};

  function prompt({device,doc,rate,lang,wish='',goals=[],strength=2}) {
    const tr=lang==='tr';
    if(typeof device!=='string'||!Object.hasOwn(profiles,device)||![1,2,3].includes(strength)||
       typeof wish!=='string'||wish.length>320||
       (rate!=null&&rate!==0&&(!Number.isInteger(rate)||rate<8000||rate>192000)))throw Error('invalid');
    const request=wish.replace(/\s+/gu,' ').trim();
    if(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(request))
      throw Error('invalid');
    if(!request){
      if(!Array.isArray(goals)||!goals.length)throw Error('unknown');
      D.create(device,goals,strength);
    }
    // Validate every band using the editor's numeric rules. Never serialize the
    // snapshot itself, its name, or extra fields supplied by an X8 or import.
    const copy=w.X8CurveEditor.snapshot({doc,axis:'gain',selected:0})?.doc;
    if(!copy)throw Error('invalid');
    const lines=copy.filters.map(f=>
      types[f.type]+' '+f.fc+' Hz '+f.gain+' dB Q '+f.q+(f.off?' OFF':''));
    return [
      'X8 EQ Studio · ChatGPT',
      profiles[device]+' · '+(rate?'PCM '+rate+' Hz':'REF 48000 Hz')+' · Preamp '+copy.preamp+' dB',
      ...lines,
      (tr?'İsteğim':'My wish')+' · '+(request||goals.join(' ')),
      tr?'Mevcut taslağı dikkate al. 1–4 uyumlu hedef seç. Belirsizse önce sor.':
        'Consider the current draft. Pick 1–4 compatible goals. Ask first if unclear.',
      tr?'MCP bağlıysa x8_design_eq aracına yalnızca device, intensity ve intents gönder.':
        'If MCP is connected, call x8_design_eq with device, intensity and intents only.',
      Object.keys(D.labels).join(' '),
      tr?'Zıt hedefleri veya treble_up ile sibilance_down hedeflerini birlikte seçme.':
        'Avoid opposite goals and combining treble_up with sibilance_down.',
      tr?'GOALS yerine hedefleri boşlukla ayırarak yaz. Yalnızca tek satırlık tarifi döndür.':
        'Replace GOALS with space-separated IDs. Return just the one-line recipe.',
      'X8EQ1 '+device+' '+strength+' GOALS'
    ].join('\n');
  }

  function parse(value,device) {
    // Never extract a recipe from prose or accept raw numeric edits. A trailing
    // line break is common when copying a one-line response on mobile.
    if(typeof value!=='string'||value.length>160||/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029]/u.test(value))
      throw Error('invalid');
    const draft=D.parse(value);
    if(draft.device!==device)throw Error('other');
    return {intents:draft.intents,intensity:draft.intensity};
  }
  w.X8EQHandoff=Object.freeze({prompt,parse});
})(window);
