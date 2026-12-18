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

  const toolIcons = {
    add:'M5 12h14M12 5v14',
    remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    bypass:'M12 3v9M6.4 6.4a8 8 0 1 0 11.2 0',
    undo:'M4 12l5-5M4 12l5 5M4 12h11a5 5 0 0 1 5 5',
    redo:'M20 12l-5-5M20 12l-5 5M20 12H9a5 5 0 0 0-5 5',
    reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7'
  };
  function tool(key, label, compact=false) {
    return '<button type="button" data-ce="' + key + '" aria-label="' + label + '" title="' + label + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + toolIcons[key] + '"/></svg>' +
      (compact ? '' : '<span>' + label + '</span>') + '</button>';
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
    root.classList.toggle('ceUnified', unified);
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
    root.classList.add('ceReady');
    const bands = draft.filters;
    let selected = 0;
    const bandName = t('Band', 'Bant');
    const types = {4:t('Peak', 'Tepe'), 5:t('Low shelf', 'Bas rafı'), 6:t('High shelf', 'Tiz rafı')};
    function field(key, label, mode) {
      return '<label>' + label + '<input name="' + key + '" autocomplete="off" spellcheck="false" inputmode="' + mode + '"></label>';
    }
    const intro = unified ? '' : '<h2>' + t('Edit curve', 'Eğriyi düzenle') + '</h2>' +
      '<p>' + t('Drag a point to adjust the local draft.', 'Yerel taslakta bir noktayı sürükle.') + '</p>';
    const legend = unified ?
      '<span class="ceRefKey">' + t('Original', 'Orijinal') + '</span><span class="ceEditKey">' +
      t('Edited', 'Düzenlenen') + '</span><span class="ceRate"></span>' :
      '<span>' + t('Filters only', 'Yalnız filtreler') + '</span><span>48 kHz · dB / Hz</span>';
    const tools = unified ?
      tool('bypass', t('Bypass', 'Atla')) + tool('add', t('Add band', 'Bant ekle'), true) +
      tool('remove', t('Remove band', 'Bandı kaldır'), true) :
      '<button type="button" data-ce="add">' + t('+ Add', '+ Ekle') + '</button>' +
      '<button type="button" data-ce="remove">' + t('Remove', 'Kaldır') + '</button>';
    const actions = unified ?
      '<div class="ceHistory">' + tool('undo', t('Undo', 'Geri al')) + tool('redo', t('Redo', 'Yinele')) +
      tool('reset', t('Reset', 'Sıfırla')) + '</div>' :
      '<div class="ceActions">' + cancel +
      (onHear ? '<button type="button" data-ce="hear">' + t('Hear edit', 'Dinle') + '</button>' : '') +
      '<button type="button" data-ce="done">' + t('Use as B', onHear?'B yap':'B olarak kullan') + '</button></div>';
    root.innerHTML = intro +
      '<div class="ceChart"><div class="ceLegend">' + legend + '</div>' +
      '<svg viewBox="0 0 360 202" role="img" aria-label="' +
      t('Modeled filter response before preamp', 'Ön kazanç hariç tahmini filtre eğrisi') + '">' +
      '<g class="ceGrid">' + grid() + '</g>' + (unified ? '<path class="ceOriginal"/>' : '') +
      '<path class="ceLine"/><g class="cePoints"></g></svg></div>' +
      '<div class="ceTools"><select aria-label="' + bandName + '"></select>' + tools + '</div>' +
      '<div class="ceFields">' +
      (unified ? '<label>' + t('Filter', 'Filtre') + '<select data-ce="type">' +
      Object.entries(types).map(([id,label]) => '<option value="' + id + '">' + label + '</option>').join('') +
      '</select></label>' : '') + field('fc', t('Freq. (Hz)', 'Frekans (Hz)'), 'numeric') +
      field('gain', t('Gain (dB)', 'Kazanç (dB)'), 'text') + field('q', 'Q', 'decimal') + '</div>' +
      '<div class="ceTrim">' + field('preamp', t('Preamp (dB)', 'Ön kazanç (dB)'), 'text') +
      '<div><span class="cePeak"></span><button type="button" data-ce="fit"></button></div></div>' +
      '<p class="ceHint" role="status"></p>' + actions;

    const svg = get('.ceChart svg'), select = get('.ceTools select'), type = get('[data-ce=type]');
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
    // A bypass is reversible in the local draft. The transport gets only
    // stock filters, with disabled bands neutralized and no local flags.
    const effective = () => copyDraft({...draft, filters:bands.map(b => b.off ? {...b, gain:0} : b)}, unified);
    const snapshot = () => ({selected, preamp:draft.preamp, filters:bands.map(b => ({...b}))});
    const signature = p => JSON.stringify([p.preamp, p.filters]);
    const start = snapshot(), baseline = signature(start);
    const undo = [], redo = [];
    const bypass = get('[data-ce=bypass]');
    let editing = null, drag = null;
    function remember(before) {
      if (undo.length === 60) undo.shift();
      undo.push(before);
      redo.length = 0;
    }
    function restore(s) {
      selected = s.selected;
      draft.preamp = s.preamp;
      bands.splice(0, bands.length, ...s.filters.map(b => ({...b})));
    }
    function commit(e, before) {
      if (unified && e.isTrusted && root.isConnected && !invalid() && !unsafe() &&
          signature(before) !== signature(draft) && !aboveNyquist()) onCommit?.(effective());
    }
    const path = model => model.points.length ? 'M' + model.points.map(([hz, gain]) =>
      x(hz).toFixed(2) + ' ' + y(gain).toFixed(2)).join('L') : '';
    let sampleRate = 48000, referenceClipped = false;
    const aboveNyquist = () => bands.some(b => b.fc >= sampleRate / 2);
    const clipped = model => model.points.some(([, gain]) => Math.abs(gain) > 15.00001);
    function setRate(hz) {
      const known = Number.isFinite(hz) && hz >= 8000 && hz <= 768000;
      sampleRate = known ? hz : 48000;
      get('.ceRate').textContent = (known ? t('Filters', 'Filtreler') : t('Reference', 'Referans')) +
        ' · ' + format(sampleRate / 1000) + ' kHz';
      const ref = X8EQ.response({...original, preamp:0}, sampleRate);
      referenceClipped = clipped(ref);
      get('.ceOriginal').setAttribute('d', path(ref));
      get('.ceRefKey').hidden = !ref.points.length;
    }
    if (unified) {
      setRate(rate);
      cleanup.setRate = hz => {
        if (rate === hz) return;
        rate = hz;
        setRate(rate);
        paint();
      };
    }
    function paint() {
      const clean = effective();
      const model = X8EQ.response({preamp:0, filters:clean.filters}, sampleRate);
      get('.ceLine').setAttribute('d', path(model));
      const point = i => '<g transform="translate(' + x(bands[i].fc) + ' ' + y(bands[i].gain) + ')"' +
        ' class="' + (i === selected ? 'ceSelected' : '') + (bands[i].off ? ' ceOff' : '') +
        '"><circle r="10"/><text y="4">' + (i+1) + '</text></g>';
      get('.cePoints').innerHTML = bands.map((_, i) => i === selected ? '' : point(i)).join('') + point(selected);
      get('.cePeak').textContent = t('Peak with preamp ', 'Ön kazançla tepe ') +
        (model.peakDb === null ? '—' : db(model.peakDb + draft.preamp));
      const bad = invalid(), total = boosts(), hint = get('.ceHint');
      const blocked = !!bad || unsafe() || !model.points.length;
      const moving = unified && !!drag;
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
      if (clipped(model) || referenceClipped) hint.textContent += t(' · Graph limited to ±15 dB', ' · Grafik ±15 dB ile sınırlı');
      if (unified) {
        const dirty = !!bad || signature(draft) !== baseline;
        const off = !!bands[selected].off;
        type.disabled = moving || !!bad || off;
        bypass.disabled = moving || !!bad;
        bypass.setAttribute('aria-pressed', String(off));
        get('[data-ce=undo]').disabled = moving || (!bad && !undo.length);
        get('[data-ce=redo]').disabled = moving || !!bad || !redo.length;
        get('[data-ce=reset]').disabled = moving || !dirty;
        for (const field of fields) field.disabled = moving || (off && field.name !== 'preamp');
        onChange(blocked ? null : clean, dirty, moving);
      }
    }

    function sync() {
      for (const el of fields) {
        el.value = format(values(el.name)[el.name]);
        el.removeAttribute('aria-invalid');
      }
      if (type) type.value = String(bands[selected].type);
      select.innerHTML = bands.map((b, i) => '<option value="' + i + '">' +
        (unified ? (i+1) + ' · ' + types[b.type] : bandName + ' ' + (i+1) + ' / ' + bands.length) +
        (b.off ? t(' · Off', ' · Kapalı') : '') + '</option>').join('');
      select.value = String(selected);
      paint();
    }
    for (const el of fields) {
      // All keystrokes during one visit to a field form a single undo step.
      // Leaving an input never auditions a curve, even when focus moves to Apply.
      el.onblur = () => { editing = null; };
      el.oninput = () => {
        const n = fieldValue(el);
        el.setAttribute('aria-invalid', String(n === null));
        if (n !== null && values(el.name)[el.name] !== n) {
          if (unified && editing !== el) remember(snapshot());
          editing = el;
          values(el.name)[el.name] = n;
        }
        paint();
      };
    }
    select.onchange = () => { selected = Number(select.value); sync(); };
    function action(button, change, history=false) {
      button.onclick = e => {
        if (button.disabled || drag) return;
        const before = snapshot();
        change();
        if (unified && !history && signature(before) !== signature(draft)) remember(before);
        sync();
        commit(e, before);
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
    if (unified) {
      type.onchange = e => {
        const id = Number(type.value);
        if (type.disabled || ![4,5,6].includes(id) || id === bands[selected].type) return;
        const before = snapshot();
        bands[selected].type = id;
        if (id !== 4 && bands[selected].q > .71) bands[selected].q = .7;
        remember(before);
        sync();
        commit(e, before);
      };
      action(bypass, () => {
        if (bands[selected].off) delete bands[selected].off;
        else bands[selected].off = true;
      });
      action(get('[data-ce=reset]'), () => restore(start));
      action(get('[data-ce=undo]'), () => {
        if (invalid()) return;
        redo.push(snapshot());
        restore(undo.pop());
      }, true);
      action(get('[data-ce=redo]'), () => {
        undo.push(snapshot());
        restore(redo.pop());
      }, true);
    } else {
      get('[data-ce=cancel]').onclick = () => onCancel();
      done.onclick = () => {
        if (!invalid() && !unsafe()) onDone(copyDraft(draft));
      };
    }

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
      if (bands[selected].off) { sync(); return; }
      svg.setPointerCapture(event.pointerId);
      drag = {id:event.pointerId, scale, x:event.clientX, y:event.clientY,
        band:bands[i], fc:bands[i].fc, gain:bands[i].gain, moving:false, before:snapshot()};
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
      const before = drag.before;
      drag = null;
      if (unified && signature(before) !== signature(draft)) remember(before);
      paint();
      commit(event, before);
    };
    sync();
    return cleanup;
  }
  editor.canEdit = preset => !!copyDraft(preset);
  editor.canEditUnified = preset => !!copyDraft(preset, true);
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
