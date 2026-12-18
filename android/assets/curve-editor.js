/* Draft edits stay local. A listening tap may pass a validated copy to Live EQ. */
(function () {
  'use strict';
  const limits = {
    fc:[20, 20000, 1], gain:[-15, 15, 10], q:[0.1, 10, 100], preamp:[-15, 0, 10]
  };
  function read(key, value) {
    if (typeof value === 'string') {
      value = value.trim().replace(',', '.');
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value)) return null;
      value = Number(value);
    }
    const [lo, hi, scale] = limits[key];
    if (!Number.isFinite(value) || value < lo || value > hi) return null;
    const rounded = Math.round(value * scale) / scale;
    return rounded === value ? rounded || 0 : null;
  }
  function copyDraft(preset) {
    if (preset == null) preset = {filters:[], preamp:0};
    if (preset.invalid || preset.autoPre === 1) return null;
    let filters = preset.filters;
    if (typeof filters === 'string' && filters.length <= 262144) {
      try { filters = JSON.parse(filters); } catch (_) { return null; }
    }
    if (!Array.isArray(filters) || filters.length > 10) return null;
    const preamp = read('preamp', preset.preamp ?? (filters.length ? null : 0));
    if (preamp === null) return null;
    const bands = [];
    for (const f of filters) {
      if (!f || ![4, '4', 'PEAKING'].includes(f.type)) return null;
      const fc = read('fc', f.fc), gain = read('gain', f.gain), q = read('q', f.q);
      if ([fc, gain, q].includes(null)) return null;
      bands.push({type:4, fc, gain, q});
    }
    if (!bands.length) bands.push({type:4, fc:1000, gain:0, q:1});
    const name = typeof preset.name === 'string' && preset.name.trim() ? preset.name : 'Flat';
    return {name, autoPre:0, canDel:1, preamp, filters:bands};
  }

  // Place a neutral new band in the widest unoccupied logarithmic interval.
  function nextCenter(bands) {
    const hz = [20, ...bands.map(b => b.fc), 20000].sort((a, b) => a - b);
    let best = 1;
    for (let i = 2; i < hz.length; ++i)
      if (hz[i] / hz[i-1] > hz[best] / hz[best-1]) best = i;
    return Math.round(Math.sqrt(hz[best] * hz[best-1]));
  }

  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const x = hz => 35 + Math.log10(hz / 20) * 102;
  const y = db => 92 - clamp(db, -15, 15) * 5;
  function grid() {
    let lines = '';
    for (const hz of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) {
      const tick = [50, 200, 2000, 10000].includes(hz) ? 'class="ceMinor" ' : '';
      lines += '<path d="M' + x(hz) + ' 17v150"/><text ' + tick + 'x="' + x(hz) + '" y="193">' +
        (hz >= 1000 ? hz / 1000 + 'k' : hz) + '</text>';
    }
    for (const db of [-15, -10, -5, 0, 5, 10, 15]) {
      lines += '<path ' + (db === 0 ? 'class="ceZero" ' : '') + 'd="M35 ' + y(db) + 'h306"/><text x="15" y="' + (y(db)+4) + '">' +
        (db > 0 ? '+' : '') + db + '</text>';
    }
    return lines;
  }

  function editor(host, {preset, onDone, onCancel, onHear, canHear}) {
    const tr = window.X8Locale?.get() === 'tr';
    const t = (en, turkish) => tr ? turkish : en;
    const draft = copyDraft(preset);
    const root = document.createElement('section');
    root.className = 'curveEditor';
    root.setAttribute('translate', 'no');
    const get = selector => root.querySelector(selector);
    const cleanup = () => root.remove();
    const cancel = '<button type="button" data-ce="cancel">' + t('Cancel', 'İptal') + '</button>';
    host.replaceChildren(root);
    if (!draft) {
      root.innerHTML = '<p>' + t('This preset cannot be edited. Start with a flat curve or up to 10 supported peaking bands.',
        'Bu profil düzenlenemiyor. Düz bir eğriyle veya en fazla 10 desteklenen tepe filtresiyle başlayın.') + '</p>' + cancel;
      get('button').onclick = () => onCancel();
      return cleanup;
    }
    root.classList.add('ceReady');
    const bands = draft.filters;
    let selected = 0;
    const bandName = t('Band', 'Bant');
    function field(key, label, mode) {
      return '<label>' + label + '<input name="' + key + '" autocomplete="off" spellcheck="false" inputmode="' + mode + '"></label>';
    }
    root.innerHTML =
      '<h2>' + t('Edit curve', 'Eğriyi düzenle') + '</h2>' +
      '<p>' + t('Drag a point to adjust the local draft.', 'Yerel taslakta bir noktayı sürükle.') + '</p>' +
      '<div class="ceChart"><div class="ceLegend"><span>' + t('Filters only', 'Yalnız filtreler') +
      '</span><span>48 kHz · dB / Hz</span></div>' +
      '<svg viewBox="0 0 360 202" role="img" aria-label="' +
      t('Modeled filter response before preamp', 'Ön kazanç hariç tahmini filtre eğrisi') + '">' +
      '<g class="ceGrid">' + grid() + '</g><path class="ceLine"/><g class="cePoints"></g></svg></div>' +
      '<div class="ceTools"><select aria-label="' + bandName + '"></select>' +
      '<button type="button" data-ce="add">' + t('+ Add', '+ Ekle') + '</button>' +
      '<button type="button" data-ce="remove">' + t('Remove', 'Kaldır') + '</button></div>' +
      '<div class="ceFields">' + field('fc', t('Freq. (Hz)', 'Frekans (Hz)'), 'numeric') +
      field('gain', t('Gain (dB)', 'Kazanç (dB)'), 'text') + field('q', 'Q', 'decimal') + '</div>' +
      '<div class="ceTrim">' + field('preamp', t('Preamp (dB)', 'Ön kazanç (dB)'), 'text') +
      '<div><span class="cePeak"></span><button type="button" data-ce="fit"></button></div></div>' +
      '<p class="ceHint" role="status"></p><div class="ceActions">' + cancel +
      (onHear ? '<button type="button" data-ce="hear">' + t('Hear edit', 'Dinle') + '</button>' : '') +
      '<button type="button" data-ce="done">' + t('Use as B', onHear?'B yap':'B olarak kullan') + '</button></div>';

    const svg = get('svg'), select = get('select');
    const add = get('[data-ce=add]'), remove = get('[data-ce=remove]');
    const fit = get('[data-ce=fit]'), done = get('[data-ce=done]');
    const hear = get('[data-ce=hear]');
    if (hear) {
      cleanup.update = () => { hear.disabled = done.disabled || !canHear(draft); };
      hear.onclick = e => {
        if (e.isTrusted && root.isConnected && !invalid() && !unsafe() && canHear(draft))
          onHear(copyDraft(draft));
      };
    }
    const fields = Array.from(root.querySelectorAll('input'));
    const values = key => key === 'preamp' ? draft : bands[selected];
    const format = n => (tr ? String(n).replace('.', ',') : String(n));
    const db = n => format(Math.round(n * 10) / 10) + ' dB';
    // Keep headroom independent of the preview sample rate and sampled maxima.
    const boosts = () => bands.reduce((sum, b) => sum + Math.max(0, Math.round(b.gain * 10)), 0);
    const invalid = () => fields.find(el => read(el.name, el.value) === null);
    const unsafe = () => boosts() + Math.round(draft.preamp * 10) > 0;
    function paint() {
      const model = X8EQ.response({preamp:0, filters:bands}, 48000);
      const clipped = model.points.some(([, gain]) => Math.abs(gain) > 15.00001);
      get('.ceLine').setAttribute('d', 'M' + model.points.map(([hz, gain]) =>
        x(hz).toFixed(2) + ' ' + y(gain).toFixed(2)).join('L'));
      const point = i => '<g transform="translate(' + x(bands[i].fc) + ' ' + y(bands[i].gain) + ')"' +
        (i === selected ? ' class="ceSelected"' : '') + '><circle r="10"/><text y="4">' + (i+1) + '</text></g>';
      get('.cePoints').innerHTML = bands.map((_, i) => i === selected ? '' : point(i)).join('') + point(selected);
      get('.cePeak').textContent = t('Peak with preamp ', 'Ön kazançla tepe ') + db(model.peakDb + draft.preamp);
      const bad = invalid(), total = boosts(), hint = get('.ceHint');
      select.disabled = !!bad;
      add.disabled = !!bad || bands.length >= 10;
      remove.disabled = !!bad || bands.length <= 1;
      done.disabled = !!bad || unsafe();
      cleanup.update?.();
      fit.disabled = !!bad || total > 150 || !unsafe();
      fit.textContent = total > 150 ? t('Trim limit −15 dB', 'Alt sınır −15 dB') :
        (unsafe() ? t('Set to ', 'Ayarla · ') : t('Max ', 'En fazla ')) + db(-total / 10);
      hint.classList.toggle('ceWarn', done.disabled);
      if (bad) {
        const [lo, hi, scale] = limits[bad.name];
        hint.textContent = bad.parentElement.textContent + ' · ' + format(lo) + ' – ' + format(hi) +
          t(' in steps of ', ' · Adım ') + format(1 / scale);
      } else if (total > 150) {
        hint.textContent = t('Reduce total boosts to 15 dB or less. Current total ',
          'Toplam artışı 15 dB veya altına indir. Şu an ') + db(total / 10);
      } else {
        hint.textContent = unsafe() ? t('Lower the preamp to offset all boosts.', 'Artışı dengelemek için ön kazancı azalt.') :
          t('Manual preamp · ', 'Manuel ön kazanç · ') +
          db((-Math.round(draft.preamp * 10) - total) / 10) + t(' headroom', ' pay');
      }
      if (clipped) hint.textContent += t(' · Graph limited to ±15 dB', ' · Grafik ±15 dB ile sınırlı');
    }

    function sync() {
      for (const el of fields) {
        el.value = format(values(el.name)[el.name]);
        el.removeAttribute('aria-invalid');
      }
      select.innerHTML = bands.map((_, i) => '<option value="' + i + '">' +
        bandName + ' ' + (i+1) + ' / ' + bands.length + '</option>').join('');
      select.value = String(selected);
      paint();
    }
    for (const el of fields) {
      el.oninput = () => {
        const n = read(el.name, el.value);
        el.setAttribute('aria-invalid', String(n === null));
        if (n !== null) values(el.name)[el.name] = n;
        paint();
      };
    }
    select.onchange = () => { selected = Number(select.value); sync(); };
    add.onclick = () => {
      bands.push({type:4, fc:nextCenter(bands), gain:0, q:1});
      selected = bands.length - 1;
      sync();
    };
    remove.onclick = () => {
      bands.splice(selected, 1);
      selected = Math.min(selected, bands.length-1);
      sync();
    };
    fit.onclick = () => { draft.preamp = -boosts() / 10 || 0; sync(); };
    get('[data-ce=cancel]').onclick = () => onCancel();
    done.onclick = () => {
      if (!invalid() && !unsafe()) onDone(copyDraft(draft));
    };

    // Capture on the SVG so dragging survives replacement of the point labels.
    // Preserve grab offset so tapping the edge of a handle never retunes a band.
    let drag = null;
    svg.onpointerdown = event => {
      if (drag || event.button !== 0 || invalid()) return;
      const rect = svg.getBoundingClientRect(), scale = rect.width / 360;
      let i = -1, nearest = 22;
      bands.forEach((band, index) => {
        const distance = Math.hypot(event.clientX - rect.left - x(band.fc) * scale,
          event.clientY - rect.top - y(band.gain) * scale);
        if (distance < nearest || (distance === nearest && index === selected)) {
          nearest = distance;
          i = index;
        }
      });
      if (i < 0) return;
      svg.setPointerCapture(event.pointerId);
      selected = i;
      drag = {id:event.pointerId, scale, x:event.clientX, y:event.clientY,
        band:bands[i], fc:bands[i].fc, gain:bands[i].gain, moving:false};
      sync();
    };
    svg.onpointermove = event => {
      if (!drag || event.pointerId !== drag.id || bands[selected] !== drag.band) return;
      if (!drag.moving && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 3) return;
      drag.moving = true;
      const dx = (event.clientX - drag.x) / drag.scale;
      const dy = (event.clientY - drag.y) / drag.scale;
      const b = bands[selected];
      b.fc = clamp(Math.round(drag.fc * Math.pow(10, dx / 102)), 20, 20000);
      b.gain = clamp(Math.round((drag.gain - dy / 5) * 10) / 10, -15, 15) || 0;
      get('[name=fc]').value = format(b.fc);
      get('[name=gain]').value = format(b.gain);
      paint();
    };
    svg.onlostpointercapture = svg.onpointerup = svg.onpointercancel = event => {
      if (drag && event.pointerId === drag.id) drag = null;
    };
    sync();
    return cleanup;
  }
  editor.canEdit = preset => !!copyDraft(preset);
  window.X8CurveEditor = editor;
})();
