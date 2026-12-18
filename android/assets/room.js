// Local REW / CSV room traces. Only bounded frequency and level pairs survive import.
(function (w) {
  'use strict';
  const MIN = 8, LIMIT = 320, RATE = 48000, CHANNELS = ['left','right'];
  const errors = {
    size:['Choose a smaller text export.', 'Daha küçük bir metin dosyası seçin.'],
    format:['Use one trace with Hz, dB and optional phase in degrees.',
      'Tek ölçüm seçin. Sütunlar Hz, dB ve isteğe bağlı olarak derece cinsinden faz olmalı.'],
    range:['Check the frequency and dB values in the export.',
      'Dosyadaki frekans ve dB değerlerini kontrol edin.'],
    duplicate:['Several levels share a frequency. Export one channel per file.',
      'Aynı frekansta birden fazla seviye var. Her kanalı ayrı dosyaya aktarın.'],
    short:['Include at least 8 different frequencies between 20 Hz and 20 kHz.',
      '20 Hz ile 20 kHz arasında en az 8 farklı frekans gerekli.']
  };
  function errorMessage(error, lang) {
    const pair = Object.prototype.hasOwnProperty.call(errors,error?.code) ? errors[error.code] : errors.format;
    return pair[lang === 'tr' ? 1 : 0];
  }
  function reject(code) {
    const e = new Error(errors[code][0]);
    e.code = code;
    throw e;
  }
  function valid(trace) {
    return Array.isArray(trace) && trace.length >= MIN && trace.length <= LIMIT &&
      trace.every((p,i) => Array.isArray(p) && p.length === 2 &&
        Number.isFinite(p[0]) && p[0] >= 20 && p[0] <= 20000 &&
        (!i || p[0] > trace[i-1][0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 240);
  }

  // Keep both endpoints and the real peak and dip in each logarithmic interval.
  // Reserve one tenth of the bin density for sample rank so densely clustered
  // sweeps with a few isolated frequencies still retain useful detail.
  function reduce(points) {
    if (points.length <= LIMIT) return points;
    const last = points.length - 1, base = points[0][0], span = Math.log(points[last][0]/base);
    const out = [points[0]];
    let start = 1;
    for (let n = 1; n <= (LIMIT-2)/2; n++) {
      const bound = n*2/(LIMIT-2);
      let lo = start, hi = start;
      while (start < last && (n === (LIMIT-2)/2 ||
             .9*Math.log(points[start][0]/base)/span + .1*start/last < bound)) {
        if (points[start][1] < points[lo][1]) lo = start;
        if (points[start][1] >= points[hi][1]) hi = start;
        start++;
      }
      if (lo === start) continue;
      out.push(points[Math.min(lo,hi)]);
      if (lo !== hi) out.push(points[Math.max(lo,hi)]);
    }
    out.push(points[last]);
    return out;
  }

  const numeric = /^[+-]?(?:\d+[.,]?\d*|[.,]\d+)(?:e[+-]?\d+)?$/i;
  function number(raw) {
    const text = raw.trim().replace(/^"([^"]*)"$/, '$1').trim();
    if (!numeric.test(text)) reject('format');
    const v = Number(text.replace(',','.'));
    if (!Number.isFinite(v)) reject('range');
    return v;
  }
  function delimiter(row) {
    if (row.includes(';')) return ';';
    if (row.includes('\t')) return '\t';
    // Disambiguate decimal commas in space-delimited REW exports.
    const parts = row.split(/\s+/);
    if (parts.length > 1 && parts.every(p => numeric.test(p) && !p.endsWith(','))) return /\s+/;
    return row.includes(',') ? ',' : /\s+/;
  }
  function parse(text) {
    if (typeof text !== 'string' || text.includes('\0')) reject('format');
    if (text.length > 2*1024*1024) reject('size');
    let sep, width, header = false;
    const values = new Map();
    for (const raw of text.split(/[\r\n]+/)) {
      // REW prefixes column labels with *. Validate these too, so e.g.
      // impedance vs frequency cannot be mistaken for a speaker level.
      const row = raw.trim().replace(/^[*#]\s*(?=freq(?:uency)?\s*[(\[]\s*(?:k|m)?hz[)\]])/i,'');
      if (!row || /^(?:[*#!]|\/\/|;[^\d,.+-])/.test(row)) continue;
      if (row.length > 256) reject('format');
      if (!width && !header && /^sep=[;,]$/i.test(row)) {
        sep = row[4];
        continue;
      }
      if (!width && !header && /^"?(?:freq(?:uency)?|frekans|hz|f)(?![a-z])/i.test(row)) {
        const fields = row.toLowerCase().replace(/["()[\]_:]/g,' ').trim();
        if (!/^(?:freq(?:uency)?|frekans|hz|f)\b(?:\s+hz)?[\s;,]+(?:spl|level|magnitude|mag|db(?:spl|fs)?|seviye|genlik)\b/.test(fields) ||
            /\b(?:khz|mhz|dbv|ohms?|pa|volts?|seconds?)\b/.test(fields)) reject('format');
        const cols = row.split(/[;,\t]/);
        if (cols.length > 3 || (cols.length === 3 && !/(?:phase|faz|deg|°)/i.test(cols[2]))) reject('format');
        header = true;
        continue;
      }
      if (!sep) sep = delimiter(row);
      const fields = row.split(sep);
      if (fields.length < 2 || fields.length > 3 || (width && width !== fields.length)) reject('format');
      width = fields.length;
      const hz = number(fields[0]), db = number(fields[1]);
      if (width === 3) number(fields[2]); // Check syntax, then discard phase.
      if (hz < 0 || hz > 1e7 || Math.abs(db) > 240) reject('range');
      if (hz < 20 || hz > 20000) continue;
      if (values.has(hz) && values.get(hz) !== db) reject('duplicate');
      values.set(hz,db);
      if (values.size > 200000) reject('size');
    }
    if (values.size < MIN) reject('short');
    return reduce(Array.from(values).sort((a,b) => a[0]-b[0]));
  }

  // Interpolate in log frequency only inside the imported band. This is a
  // display aid, never an extrapolation, calibration or correction estimate.
  function levelAt(points,hz) {
    let lo = 0, hi = points.length-1;
    if (!Number.isFinite(hz) || hz < points[lo][0] || hz > points[hi][0]) return null;
    while (hi-lo > 1) {
      const mid = (lo+hi)>>1;
      if (points[mid][0] < hz) lo = mid;
      else hi = mid;
    }
    const [a,x] = points[lo], [b,y] = points[hi];
    return x+(y-x)*Math.log(hz/a)/Math.log(b/a);
  }
  function predict(trace,preset,trim = false) {
    if (!valid(trace) || !preset) return null;
    const model = w.X8EQ.response(trim ? preset : {...preset, preamp:0}, RATE);
    if (!model.points.length) return null;
    // Add the model grid and exact filter centres between original samples.
    const grid = new Set(trace.map(p=>p[0]));
    for (const [hz] of model.points) {
      if (hz >= trace[0][0] && hz <= trace[trace.length-1][0]) grid.add(hz);
    }
    return Array.from(grid).sort((a,b)=>a-b).map(hz=>[hz,levelAt(trace,hz)+model.gainAt(hz)]);
  }

  const escape = value => String(value).replace(/[&<>"']/g, c=>'&#'+c.charCodeAt(0)+';');
  const state = new WeakMap();
  function render({host,traces,choices = [],pick,save,lang}) {
    const t = (en,tr)=>lang==='tr'?tr:en;
    const labels = {left:t('Left','Sol'),right:t('Right','Sağ'),both:t('Left vs right','Sol ve sağ')};
    const loaded = CHANNELS.filter(side=>valid(traces?.[side]));
    const s = state.get(host) || {mode:'left', profile:0, trim:false, hz:160};
    state.set(host,s);
    if (s.pending && loaded.includes(s.pending)) s.mode = s.pending;
    s.pending = null;
    if (s.id !== undefined) s.profile = choices.findIndex(item=>item.id===s.id);
    const options = loaded.length === 2 ? [...loaded,'both'] : loaded;
    if (!options.includes(s.mode)) s.mode = loaded[0] || 'left';
    if (!choices[s.profile]) s.profile = 0;
    const imported = loaded.length > 0;
    const sideName = side => labels[side]+t(' speaker',' hoparlör');
    const file = side => {
      const present = loaded.includes(side);
      const action = present ? t('Replace','Değiştir') : t('Import','İçe aktar');
      const text = present ? t('Loaded','Yüklendi') : t('No trace','Ölçüm yok');
      return '<div class="roomFile"><div><strong>'+sideName(side)+'</strong><span>'+
        (present?'<i></i>':'')+text+'</span></div><button type="button" data-room-pick="'+side+
        '" aria-label="'+sideName(side)+' · '+action+'">'+action+'</button>'+
        (present?'<button type="button" data-room-remove="'+side+'" aria-label="'+sideName(side)+' · '+
          t('Remove','Kaldır')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/></svg></button>':'')+'</div>';
    };
    host.innerHTML = '<section class="roomPanel panel"><div class="roomTitle"><h3>'+
      t('Room response','Oda yanıtı')+'</h3><span class="chip">LYD 5</span></div>'+
      (imported?'<div class="roomExplore"></div>':
      '<p>'+t('Import a measurement for each speaker to preview how EQ changes the response at your seat.',
        'EQ’nun dinleme noktanızdaki etkisini görmek için her hoparlörün ölçümünü ayrı ayrı içe aktarın.')+'</p>')+
      '<div class="roomFiles">'+CHANNELS.map(file).join('')+'</div><div class="roomNotice" role="status"></div>'+
      '<details><summary>'+t('REW and CSV import guide','REW ve CSV içe aktarma rehberi')+'</summary><p>'+
      t('Measure each speaker separately, in the same position, with EQ off. In REW, export the measurement as text. Use a separate TXT or CSV file for each side.',
        'EQ kapalıyken her hoparlörü aynı noktadan ayrı ayrı ölçün. REW’de ölçümü metin olarak dışa aktarın. Her kanal için ayrı bir TXT veya CSV dosyası kullanın.')+
      '</p><p>'+t('Use frequency (Hz), level (dB) and optional phase (°) in that order. Separate them with spaces, tabs, commas or semicolons. Include at least 8 frequencies from 20 Hz to 20 kHz. Limit each file to 2 MiB.',
        'Sütun sırası frekans (Hz), seviye (dB) ve isteğe bağlı faz (°). Ayraç olarak boşluk, sekme, virgül veya noktalı virgül kullanın. 20 Hz ile 20 kHz arasında en az 8 frekans gerekli. Dosya boyutu en fazla 2 MiB olmalı.')+
      '</p><p>'+t('Up to 320 points per speaker are kept on this phone. The plot interpolates between them. Levels use the file’s reference and do not determine listening volume.',
        'Telefonda her hoparlör için en fazla 320 nokta saklanır. Grafik ara değerleri hesaplar. Seviyeler dosyadaki referansa bağlıdır ve dinleme ses düzeyini göstermez.')+
      '</p></details></section>';
    const find = selector=>host.querySelector(selector);
    const notice = find('.roomNotice');
    host.querySelectorAll('[data-room-pick]').forEach(b=>b.onclick=()=>{
      notice.textContent='';
      s.pending=b.dataset.roomPick;
      pick(s.pending);
    });
    host.querySelectorAll('[data-room-remove]').forEach(b=>b.onclick=()=>{
      const side = b.dataset.roomRemove;
      notice.innerHTML='<p>'+t('Remove the '+labels[side].toLowerCase()+' trace from this phone?',
        labels[side]+' kanal ölçümü telefondan kaldırılsın mı?')+'</p><button type="button" data-room-cancel>'+
        t('Cancel','Vazgeç')+'</button><button type="button" data-room-confirm>'+t('Remove','Kaldır')+'</button>';
      find('[data-room-cancel]').onclick=()=>{notice.textContent='';b.focus();};
      find('[data-room-confirm]').onclick=()=>{
        if (!save(side,null)) notice.textContent=t('Removal failed. Try again.','Kaldırılamadı. Yeniden deneyin.');
      };
      find('[data-room-cancel]').focus();
    });
    if (!imported) return;
    const area = find('.roomExplore');
    area.innerHTML = (options.length > 1?'<div class="pair roomModes">'+options.map(m=>
      '<button type="button" data-room-mode="'+m+'">'+labels[m]+'</button>').join('')+'</div>':
      '<p class="roomSide">'+sideName(s.mode)+'</p>')+
      '<div class="roomOptions"><label for="roomPreset">'+t('Preview EQ','EQ önizleme')+'</label>'+
      '<select id="roomPreset">'+choices.map((c,i)=>'<option value="'+i+'">'+escape(c.name)+'</option>').join('')+
      '</select></div><div class="roomChart"></div>'+
      '<div class="roomRef"><button type="button" id="roomTrim"></button><span>48 kHz · model</span></div>'+
      '<p class="roomExplain"></p>';
    const select = find('#roomPreset'), trim = find('#roomTrim');
    select.value = String(s.profile);
    const decimal = n=>n.toFixed(1).replace('.',t('.',','));
    function draw() {
      const both = s.mode==='both', primary = both ? 'left' : s.mode;
      const raw = traces[primary], choice=choices[s.profile];
      s.id = choice?.id;
      const overlay = both ? traces.right : predict(raw,choice?.preset,s.trim);
      area.querySelectorAll('[data-room-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.roomMode===s.mode)));
      find('.roomOptions').hidden=both||!choice;
      find('.roomRef').hidden=both||!overlay;
      trim.setAttribute('aria-pressed',String(s.trim));
      trim.textContent = t('Preamp','Ön kazanç')+' '+(s.trim?t('on','açık'):t('off','kapalı'));
      find('.roomExplain').textContent=both?
        t('Both measurements use the original levels, without EQ.','İki kanal da dosyadaki seviyelerle, EQ eklenmeden gösterilir.'):
        !overlay?t('Only measured data is available.','Yalnızca ölçüm verileri mevcut.'):
        t('The prediction adds the selected EQ to the file. Your X8 stays unchanged.',
          'Tahmin, seçilen EQ’yu ölçüme ekler. X8 ayarları değişmez.');
      const names = both?[labels.left,labels.right]:[t('Measured','Ölçüm'),t('Predicted','Tahmin')];
      const lines = overlay?[raw,overlay]:[raw];
      const all=lines.flat();
      const levels = all.map(p=>p[1]);
      const min = Math.min(...levels), max = Math.max(...levels);
      const step = [2,3,5,10,15,20,30,50,100,200].find(v=>(max-min+2)/v<=5) || 500;
      const low = Math.floor((min-1)/step)*step, high = Math.ceil((max+1)/step)*step;
      const x = hz=>36+263*Math.log(hz/20)/Math.log(1000), y = db=>12+134*(high-db)/(high-low);
      let grid = '';
      for (let db=low; db<=high; db+=step) {
        const pos=y(db);
        grid+='<path d="M36 '+pos+'H299"/><text x="30" y="'+(pos+4)+'" text-anchor="end">'+db+'</text>';
      }
      for (const hz of [20,100,1000,10000,20000]) {
        const pos=x(hz);
        grid+='<path d="M'+pos+' 12V146"/><text x="'+pos+'" y="163" text-anchor="middle">'+
          (hz>=1000?hz/1000+'k':hz)+'</text>';
      }
      const path = line=>line.map(([hz,db],i)=>(i?'L':'M')+x(hz).toFixed(2)+' '+y(db).toFixed(2)).join('');
      const chart = find('.roomChart');
      chart.innerHTML='<div class="roomLegend">'+lines.map((_,i)=>'<span>'+names[i]+'</span>').join('')+'</div>'+
        '<svg class="roomPlot" viewBox="0 0 320 170" role="img" aria-label="'+
        t('Level in dB across 20 Hz to 20 kHz','20 Hz ile 20 kHz arasında dB seviyesi')+'">'+
        '<g class="roomGrid">'+grid+'</g>'+lines.map((line,i)=>'<path d="'+path(line)+'" class="roomLine roomColor'+i+'"/>').join('')+
        '<path class="roomCursor"/>'+lines.map((_,i)=>'<circle class="roomColor'+i+'" r="3.5"/>').join('')+'</svg>'+
        '<div class="roomReadout"><strong></strong>'+lines.map((_,i)=>'<span aria-label="'+names[i]+'"></span>').join('')+'</div>'+
        '<input type="range" class="roomSlider" min="0" max="1000" step="1" aria-label="'+
        t('Inspect frequency','Frekansı incele')+'"/>';
      const svg=find('.roomPlot'), slider=find('.roomSlider');
      const dots=svg.querySelectorAll('circle'), values=chart.querySelectorAll('.roomReadout span');
      const start=Math.min(...all.map(p=>p[0])), end=Math.max(...all.map(p=>p[0]));
      function cursor(hz) {
        s.hz = Math.max(start,Math.min(end,hz));
        const pos=x(s.hz);
        find('.roomCursor').setAttribute('d','M'+pos+' 12V146');
        const read = s.hz<100?decimal(s.hz):Math.round(s.hz);
        find('.roomReadout strong').textContent=read+' Hz';
        slider.value=String(Math.round(1000*Math.log(s.hz/start)/Math.log(end/start)));
        const info=[read+' Hz'];
        lines.forEach((line,i)=>{
          const value=levelAt(line,s.hz);
          dots[i].setAttribute('visibility',value===null?'hidden':'visible');
          if(value!==null) {
            dots[i].setAttribute('cx',pos);
            dots[i].setAttribute('cy',y(value));
          }
          values[i].textContent=value===null?'—':decimal(value)+' dB';
          info.push(names[i]+' '+values[i].textContent);
        });
        slider.setAttribute('aria-valuetext',info.join(', '));
      }
      const move = e=>{
        const rect=svg.getBoundingClientRect();
        cursor(20*Math.pow(1000,((e.clientX-rect.left)*320/rect.width-36)/263));
      };
      svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);move(e);};
      svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))move(e);};
      slider.oninput=()=>cursor(start*Math.pow(end/start,Number(slider.value)/1000));
      cursor(s.hz);
    }
    area.querySelectorAll('[data-room-mode]').forEach(b=>b.onclick=()=>{s.mode=b.dataset.roomMode;draw();});
    select.onchange=()=>{s.profile=Number(select.value);draw();};
    trim.onclick=()=>{s.trim=!s.trim;draw();};
    draw();
  }
  w.X8Room = Object.freeze({parse,valid,levelAt,predict,errorMessage,render});
})(window);
