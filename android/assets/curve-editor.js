/* Editing stays local. The host owns listening, confirmation and device writes. */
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
  function filterType(value) {
    if (typeof value === 'string') {
      const s = value.trim().toUpperCase();
      if (['4','5','6'].includes(s)) return Number(s);
      return {PEAKING:4, LOW_SHELF:5, HIGH_SHELF:6}[s];
    }
    return value;
  }
  function copyDraft(preset, shelves=false) {
    if (preset == null) preset = {filters:[], preamp:0};
    if (preset.invalid || (preset.autoPre !== undefined && ![0, '0'].includes(preset.autoPre))) return null;
    let filters = preset.filters;
    if (typeof filters === 'string' && filters.length <= 262144) {
      try { filters = JSON.parse(filters); } catch (_) { return null; }
    }
    if (!Array.isArray(filters) || filters.length > 10) return null;
    const preamp = read('preamp', preset.preamp ?? (filters.length ? null : 0));
    if (preamp === null) return null;
    const bands = [];
    for (const f of filters) {
      const type = filterType(f?.type);
      if (type !== 4 && !(shelves && (type === 5 || type === 6))) return null;
      const fc = read('fc', f.fc), gain = read('gain', f.gain), q = read('q', f.q);
      if ([fc, gain, q].includes(null) || (type !== 4 && q > .71)) return null;
      bands.push({type, fc, gain, q});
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

  function reserve(b) {
    if (b.off || !b.gain) return 0;
    return Math.max(0, Math.round(b.gain * 10)) + (b.type !== 4 && b.q === .71 ? 1 : 0);
  }
  function editor(host, {preset, onDone, onCancel, onHear, canHear, original, rate, onChange, onCommit}) {
    const unified = typeof onChange === 'function';
    const tr = window.X8Locale?.get() === 'tr';
    const t = (en, turkish) => tr ? turkish : en;
    const draft = copyDraft(preset, unified);
    const root = document.createElement('section');
    root.className = 'curveEditor';
    root.setAttribute('translate', 'no');
    const get = selector => root.querySelector(selector);
    const cleanup = () => root.remove();
    const cancel = '<button type="button" data-ce="cancel">' + t('Cancel', 'İptal') + '</button>';
    host.replaceChildren(root);
    if (!draft) {
      root.innerHTML = '<p>' + t('Editing needs a manual preamp and up to 10 supported peaking bands.',
        'Düzenleme için manuel ön kazanç ve en fazla 10 desteklenen tepe filtresi gerekir.') + '</p>' + (unified ? '' : cancel);
      if (unified) onChange(null, false);
      else get('button').onclick = () => onCancel();
      return cleanup;
    }
    if (unified) return window.X8TouchEQ(root, {preset,original,rate,onChange,onCommit},
      {read,copyDraft,nextCenter,reserve,limits});
    root.classList.add('ceReady');
    const bands = draft.filters;
    let selected = 0;
    const bandName = t('Band', 'Bant');
    function field(key, label, mode) {
      return '<label>' + label + '<input name="' + key + '" autocomplete="off" spellcheck="false" inputmode="' + mode + '"></label>';
    }
    const intro = '<h2>' + t('Edit curve', 'Eğriyi düzenle') + '</h2>' +
      '<p>' + t('Drag a point to adjust the local draft.', 'Yerel taslakta bir noktayı sürükle.') + '</p>';
    const legend =
      '<span>' + t('Filters only', 'Yalnız filtreler') + '</span><span>48 kHz · dB / Hz</span>';
    const tools =
      '<button type="button" data-ce="add">' + t('+ Add', '+ Ekle') + '</button>' +
      '<button type="button" data-ce="remove">' + t('Remove', 'Kaldır') + '</button>';
    const actions =
      '<div class="ceActions">' + cancel +
      (onHear ? '<button type="button" data-ce="hear">' + t('Hear edit', 'Dinle') + '</button>' : '') +
      '<button type="button" data-ce="done">' + t('Use as B', onHear?'B yap':'B olarak kullan') + '</button></div>';
    root.innerHTML = intro +
      '<div class="ceChart"><div class="ceLegend">' + legend + '</div>' +
      '<svg viewBox="0 0 360 202" role="img" aria-label="' +
      t('Modeled filter response before preamp', 'Ön kazanç hariç tahmini filtre eğrisi') + '">' +
      '<g class="ceGrid">' + grid() + '</g>' +
      '<path class="ceLine"/><g class="cePoints"></g></svg></div>' +
      '<div class="ceTools"><select aria-label="' + bandName + '"></select>' + tools + '</div>' +
      '<div class="ceFields">' +
      field('fc', t('Freq. (Hz)', 'Frekans (Hz)'), 'numeric') +
      field('gain', t('Gain (dB)', 'Kazanç (dB)'), 'text') + field('q', 'Q', 'decimal') + '</div>' +
      '<div class="ceTrim">' + field('preamp', t('Preamp (dB)', 'Ön kazanç (dB)'), 'text') +
      '<div><span class="cePeak"></span><button type="button" data-ce="fit"></button></div></div>' +
      '<p class="ceHint" role="status"></p>' + actions;

    const svg = get('.ceChart svg'), select = get('.ceTools select');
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
    // Match the native tenths-of-a-dB bound, including a little reserve
    // for a nonzero shelf at Q 0.71, just above 1/sqrt(2).
    const boosts = () => bands.reduce((sum, b) => sum + reserve(b), 0);
    const fieldValue = el => {
      const n = read(el.name, el.value);
      return el.name === 'q' && bands[selected].type !== 4 && n > .71 ? null : n;
    };
    const invalid = () => fields.find(el => fieldValue(el) === null);
    const unsafe = () => boosts() + Math.round(draft.preamp * 10) > 0;
    const snapshot = () => ({selected, preamp:draft.preamp, filters:bands.map(b => ({...b}))});
    let drag = null;
    function restore(s) {
      selected = s.selected;
      draft.preamp = s.preamp;
      bands.splice(0, bands.length, ...s.filters.map(b => ({...b})));
    }
    const path = model => model.points.length ? 'M' + model.points.map(([hz, gain]) =>
      x(hz).toFixed(2) + ' ' + y(gain).toFixed(2)).join('L') : '';
    const sampleRate = 48000;
    const clipped = model => model.points.some(([, gain]) => Math.abs(gain) > 15.00001);
    function paint() {
      const model = X8EQ.response({preamp:0, filters:bands}, sampleRate);
      get('.ceLine').setAttribute('d', path(model));
      const point = i => '<g transform="translate(' + x(bands[i].fc) + ' ' + y(bands[i].gain) + ')"' +
        ' class="' + (i === selected ? 'ceSelected' : '') +
        '"><circle r="10"/><text y="4">' + (i+1) + '</text></g>';
      get('.cePoints').innerHTML = bands.map((_, i) => i === selected ? '' : point(i)).join('') + point(selected);
      get('.cePeak').textContent = t('Peak with preamp ', 'Ön kazançla tepe ') +
        (model.peakDb === null ? '—' : db(model.peakDb + draft.preamp));
      const bad = invalid(), total = boosts(), hint = get('.ceHint');
      const blocked = !!bad || unsafe() || !model.points.length;
      const moving = !!drag;
      select.disabled = moving || !!bad;
      add.disabled = moving || !!bad || bands.length >= 10;
      remove.disabled = moving || !!bad || bands.length <= 1;
      if (done) done.disabled = blocked;
      cleanup.update?.();
      fit.disabled = moving || !!bad || total > 150 || !unsafe();
      fit.textContent = total > 150 ? t('Trim limit −15 dB', 'Alt sınır −15 dB') :
        (unsafe() ? t('Set to ', 'Ayarla · ') : t('Max ', 'En fazla ')) + db(-total / 10);
      hint.classList.toggle('ceWarn', blocked);
      if (bad) {
        const [lo, max, scale] = limits[bad.name];
        const hi = bad.name === 'q' && bands[selected].type !== 4 ? .71 : max;
        hint.textContent = bad.parentElement.textContent + ' · ' + format(lo) + ' – ' + format(hi) +
          t(' in steps of ', ' · Adım ') + format(1 / scale);
      } else if (!model.points.length) {
        hint.textContent = t('Set each frequency below ', 'Her frekans şu sınırın altında olmalı · ') +
          format(sampleRate / 2) + ' Hz';
      } else if (total > 150) {
        hint.textContent = t('Reduce total boosts to 15 dB or less. Current total ',
          'Toplam artışı 15 dB veya altına indir. Şu an ') + db(total / 10);
      } else {
        hint.textContent = unsafe() ? t('Lower the preamp to offset all boosts.', 'Artışı dengelemek için ön kazancı azalt.') :
          t('Manual preamp · ', 'Manuel ön kazanç · ') +
          db((-Math.round(draft.preamp * 10) - total) / 10) + t(' headroom', ' pay');
      }
      if (clipped(model)) hint.textContent += t(' · Graph limited to ±15 dB', ' · Grafik ±15 dB ile sınırlı');
    }

    function sync() {
      for (const el of fields) {
        el.value = format(values(el.name)[el.name]);
        el.removeAttribute('aria-invalid');
      }
      select.innerHTML = bands.map((b, i) => '<option value="' + i + '">' +
        bandName + ' ' + (i+1) + ' / ' + bands.length +
        '</option>').join('');
      select.value = String(selected);
      paint();
    }
    for (const el of fields) {
      el.oninput = () => {
        const n = fieldValue(el);
        el.setAttribute('aria-invalid', String(n === null));
        if (n !== null && values(el.name)[el.name] !== n) {
          values(el.name)[el.name] = n;
        }
        paint();
      };
    }
    select.onchange = () => { selected = Number(select.value); sync(); };
    function action(button, change) {
      button.onclick = () => {
        if (button.disabled || drag) return;
        change();
        sync();
      };
    }
    action(add, () => {
      bands.push({type:4, fc:nextCenter(bands), gain:0, q:1});
      selected = bands.length - 1;
    });
    action(remove, () => {
      bands.splice(selected, 1);
      selected = Math.min(selected, bands.length-1);
    });
    action(fit, () => { draft.preamp = -boosts() / 10 || 0; });
    get('[data-ce=cancel]').onclick = () => onCancel();
    done.onclick = () => {
      if (!invalid() && !unsafe()) onDone(copyDraft(draft));
    };

    // Capture on the SVG so dragging survives replacement of the point labels.
    // Preserve grab offset so tapping the edge of a handle never retunes a band.
    svg.onpointerdown = event => {
      if (drag || event.button !== 0 || invalid() || !event.isPrimary) return;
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
      selected = i;
      svg.setPointerCapture(event.pointerId);
      drag = {id:event.pointerId, scale, x:event.clientX, y:event.clientY,
        band:bands[i], fc:bands[i].fc, gain:bands[i].gain, moving:false, before:snapshot()};
      sync();
    };
    svg.onpointermove = event => {
      if (!drag || event.pointerId !== drag.id || bands[selected] !== drag.band) return;
      if (!drag.moving && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      if (!drag.moving) drag.axis = Math.abs(event.clientX - drag.x) > Math.abs(event.clientY - drag.y) ? 'fc' : 'gain';
      drag.moving = true;
      const dx = (event.clientX - drag.x) / drag.scale;
      const dy = (event.clientY - drag.y) / drag.scale;
      const b = bands[selected];
      if (drag.axis === 'fc') b.fc = clamp(Math.round(drag.fc * Math.pow(10, dx / 102)), 20, 20000);
      else b.gain = clamp(Math.round((drag.gain - dy / 5) * 10) / 10, -15, 15) || 0;
      get('[name=fc]').value = format(b.fc);
      get('[name=gain]').value = format(b.gain);
      paint();
    };
    // A pause or changed device can interrupt a gesture without dispatching
    // pointercancel. Never keep or audition an unfinished edit on resume.
    cleanup.cancelGesture = () => {
      if (!drag) return;
      const {id, before} = drag;
      drag = null;
      if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
      restore(before);
      sync();
    };
    svg.onlostpointercapture = svg.onpointerup = svg.onpointercancel = event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (event.type !== 'pointerup') { cleanup.cancelGesture(); return; }
      drag = null;
      paint();
    };
    sync();
    return cleanup;
  }
  editor.canEdit = preset => !!copyDraft(preset);
  editor.canEditUnified = preset => !!copyDraft(preset, true);
  editor.manualDraft = preset => preset && copyDraft(preset, true);
  editor.requiredTenths = preset => preset.filters.reduce((sum,b) => sum + reserve(b), 0);
  // Local snapshots keep the gain behind bypassed bands. Reconstruct a fresh
  // draft from known fields so storage cannot inject device instructions.
  editor.snapshot = raw => {
    const p = raw?.doc;
    if (!Array.isArray(p?.filters) || !p.filters.length ||
        !Number.isInteger(raw.selected) || raw.selected < 0 || raw.selected >= p.filters.length ||
        !['fc','gain','q'].includes(raw.axis) || typeof p.name !== 'string' ||
        !p.name.trim() || p.name.length > 192 ||
        /[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(p.name)) return null;
    const doc = copyDraft(p, true);
    if (!doc) return null;
    for (const [i,f] of p.filters.entries()) {
      if (f.off !== undefined && typeof f.off !== 'boolean') return null;
      if (f.off) doc.filters[i].off = true;
    }
    return {doc, selected:raw.selected, axis:raw.axis};
  };
  // Auto compensation is opaque. Offer a separate manual draft only when
  // every original filter can be represented without coercion.
  editor.manualCopy = preset => {
    if (preset?.autoPre !== 1 || !Number.isFinite(preset.preamp)) return null;
    const p = copyDraft({...preset, autoPre:0, preamp:0}, true);
    if (!p) return null;
    const required = p.filters.reduce((sum,b) => sum + reserve(b), 0);
    p.preamp = Math.max(-150, Math.min(Math.floor(preset.preamp * 10), -required)) / 10 || 0;
    return p;
  };
  window.X8CurveEditor = editor;
})();
