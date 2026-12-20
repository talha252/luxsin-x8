'use strict';
// History never owns a transport. Loading a checkpoint is just one local edit.
window.X8History = function (v, original) {
  const t = (en, tr) => window.X8Locale.get() === 'tr' ? tr : en;
  const clean = window.X8CurveEditor.snapshot;
  const clone = value => JSON.parse(JSON.stringify(value));
  const validName = name => typeof name === 'string' && !!name.trim() && name.length <= 48 &&
    !/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(name);
  const valueOf = item => {
    const snapshot = clean(item?.snapshot);
    const time = item?.time;
    if (!snapshot || !Number.isSafeInteger(time) || time < 1 || time > 8640000000000000)
      throw Error('Invalid checkpoint');
    return {snapshot, time};
  };
  const blank = () => ({version:1, next:1, draft:null, saved:[]});
  function decode(raw) {
    if (!raw) return blank();
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !Number.isSafeInteger(data.next) || data.next < 1 ||
        !Array.isArray(data.saved) || data.saved.length > 48) throw Error('Invalid record');
    const draft = data.draft === null ? null : valueOf(data.draft);
    let upper = data.next;
    const saved = data.saved.map(row => {
      if (!validName(row.name) || !Number.isSafeInteger(row.id) || row.id < 1 || row.id >= upper)
        throw Error('Invalid snapshot');
      upper = row.id;
      return {id:row.id, name:row.name, ...valueOf(row)};
    });
    return {version:1, next:data.next, draft, saved};
  }

  // Pairing identity stays in Android. Ignore mutable polling fields and preserve
  // the original preset's ordered filters, trim, mode and name in the scope.
  const key = 'history-' + (v.demo ? 'demo-' : '') + v.state.output + '/' +
    JSON.stringify([original.name, original.autoPre, original.preamp,
      original.filters.map(f => [f.type,f.fc,f.gain,f.q])]);
  const native = window.X8;
  let data = blank(), corrupt = false, error = false;
  let last = null, editing = false;
  try { data = decode(native?.getStudio?.(key)); }
  catch (_) { corrupt = true; }

  function store(next) {
    if (corrupt) return false;
    const body = next.draft || next.saved.length ? JSON.stringify(next) : '';
    error = true;
    try {
      if (body.length <= 102400 && native?.setStudio?.(key, body)) {
        data = next;
        error = false;
      }
    } catch (_) { /* Preserve existing records when storage is unavailable. */ }
    return !error;
  }
  function save(name, raw) {
    const snapshot = clean(raw);
    if (!validName(name) || !snapshot || data.saved.length >= 48 ||
        data.next === Number.MAX_SAFE_INTEGER) return false;
    const row = {id:data.next, name:name.trim(), time:Date.now(), snapshot};
    return store({...data, next:data.next + 1, saved:[row, ...data.saved]});
  }
  function remove(id) {
    if (!data.saved.some(row => row.id === id)) return false;
    return store({...data, saved:data.saved.filter(row => row.id !== id)});
  }
  function discard() {
    const ok = !data.draft || store({...data, draft:null});
    if (ok) editing = false;
    return ok;
  }
  function start() { last = null; editing = false; }
  function observe(raw, modified) {
    const snapshot = clean(raw);
    if (!snapshot) return;
    // Initial paint, view navigation, band selection and rerenders must never
    // overwrite a draft left behind by an interrupted editing session.
    const previous = last;
    last = JSON.stringify(snapshot.doc);
    if (previous === null || previous === last) return;
    if (modified) {
      editing = store({...data, draft:{snapshot, time:Date.now()}});
    } else if (editing) discard();
  }

  let sheet = null, controller, loaded, confirm = null;
  const $ = id => sheet.querySelector('#' + id);
  const isOpen = () => !!sheet?.open;
  const close = () => {
    if (isOpen()) sheet.close();
    sheet?.remove();
    sheet = controller = loaded = confirm = null;
  };
  function back() {
    if (!isOpen()) return false;
    if (confirm !== null) { confirm = null; render(); }
    else close();
    return true;
  }
  function plot(doc) {
    const filters = doc.filters.filter(f => !f.off);
    const response = window.X8EQ.response({preamp:0,filters},48000);
    const coords = [];
    for (let i=0; i<=76; ++i) {
      const db = response.gainAt?.(20 * 10**(i*3/76)) ?? 0;
      coords.push(i + ',' + (16 - Math.max(-14, Math.min(14,db*1.8))).toFixed(1));
    }
    return '<svg class="histPlot" viewBox="0 0 76 32" aria-hidden="true"><path d="M0 16h76"/>' +
      '<polyline points="' + coords.join(' ') + '"/></svg>';
  }
  function status(text, warning = false) {
    $('histStatus').textContent = text;
    $('histStatus').classList.toggle('histError', warning);
  }
  function row(item) {
    const draft = item.id === undefined, id = item.id ?? 0;
    const title = draft ? t('Working draft','Çalışma taslağı') : item.name;
    const container = document.createElement('div');
    container.className = 'histRow' + (draft ? ' histDraft' : '');
    const asking = confirm === id;
    const current = draft && editing;
    const verb = current ? t('Current','Güncel') : draft ? t('Resume','Sürdür') : t('Load','Yükle');
    container.innerHTML = '<div>' + plot(item.snapshot.doc) + '<div><bdi></bdi><time></time></div></div>' +
      (asking ?
        '<button data-hist="cancel">' + t('Cancel','İptal') + '</button>' +
        '<button data-hist="confirm">' + t('Delete','Sil') + '</button>' :
        '<button data-hist="' + (draft ? 'resume' : 'load') + '">' + verb + '</button>' +
        '<button data-hist="remove"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 9v8m4-8v8"/></svg></button>');
    container.querySelector('bdi').textContent = title;
    const clock = new Date(item.time);
    const time = container.querySelector('time');
    time.dateTime = clock.toISOString();
    time.textContent = clock.toLocaleString(t('en-GB','tr-TR'),
      {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    for (const button of container.querySelectorAll('button')) {
      const action = button.dataset.hist;
      const text = action === 'remove' ? t('Delete','Sil') : button.textContent;
      button.setAttribute('aria-label', text + ' · ' + title);
      button.disabled = current && action === 'resume';
      button.onclick = e => {
        if (!e.isTrusted || !isOpen() || !container.isConnected) return;
        if (action === 'remove') { confirm = id; render(); }
        else if (action === 'cancel') { confirm = null; render(); }
        else if (action === 'confirm') {
          if (draft ? discard() : remove(id)) confirm = null;
          render();
        } else if (controller.load(clone(item.snapshot))) {
          const done = loaded;
          close();
          done?.(clone(item.snapshot));
        }
      };
    }
    return container;
  }
  function render() {
    const {undo, redo} = controller.steps();
    $('histUndo').disabled = !undo;
    $('histRedo').disabled = !redo;
    $('histUndo').textContent = t('Undo','Geri al') + ' · ' + undo;
    $('histRedo').textContent = t('Redo','Yinele') + ' · ' + redo;
    $('histSave').disabled = corrupt || data.saved.length >= 48;
    const entries = $('histRows');
    entries.replaceChildren();
    if (data.draft) entries.append(row(data.draft));
    for (const item of data.saved) entries.append(row(item));
    if (corrupt) status(t('History could not be read. Originals kept.','Geçmiş okunamadı. Kayıtlar korundu.'),true);
    else if (error) status(t('Could not save on this phone.','Bu telefona kaydedilemedi.'),true);
    else if (data.saved.length >= 48) status(t('48 snapshots. Delete one to save another.','48 kayıt. Yenisi için birini sil.'),true);
    else status(t('On this phone · Loading keeps Live off','Bu telefonda · Yükleyince Canlı kapalı kalır'));
  }
  function open(editor, onLoad) {
    if (!editor?.snapshot || !editor.steps || !editor.load || isOpen()) return false;
    controller = editor; loaded = onLoad;
    sheet = document.createElement('dialog');
    sheet.id = 'eqHistory';
    sheet.lang = t('en','tr');
    sheet.setAttribute('translate','no');
    sheet.setAttribute('aria-labelledby','histTitle');
    sheet.innerHTML = '<div class="histHead"><h2 id="histTitle">' + t('History','Geçmiş') + '</h2>' +
      '<button id="histClose">' + t('Done','Bitti') + '</button></div>' +
      '<div class="histSteps"><button id="histUndo"></button><button id="histRedo"></button></div>' +
      '<div class="histEntry"><input id="histName" maxlength="48" autocomplete="off" ' +
      'aria-label="' + t('Snapshot name','Kayıt adı') + '" placeholder="' + t('Snapshot name','Kayıt adı') +
      '"><button id="histSave">' + t('Save','Kaydet') + '</button></div>' +
      '<p role="status" id="histStatus"></p><div id="histRows"></div>';
    document.body.append(sheet);
    sheet.oncancel = e => { e.preventDefault(); back(); };
    $('histClose').onclick = close;
    for (const action of ['Undo','Redo']) {
      $('hist'+action).onclick = e => {
        if (!e.isTrusted || !isOpen()) return;
        controller[action.toLowerCase()]();
        const snapshot = controller.snapshot(), done = loaded;
        close();
        done?.(snapshot);
      };
    }
    $('histSave').onclick = e => {
      if (!e.isTrusted || !isOpen()) return;
      const field = $('histName'), name = field.value.trim();
      if (!validName(name)) {
        status(t('Enter a snapshot name.','Kayıt adı gir.'),true);
        field.focus();
        return;
      }
      if (save(name, controller.snapshot())) {
        field.value = ''; field.blur(); confirm = null; render();
      } else status(t('Snapshot could not be saved.','Kayıt oluşturulamadı.'),true);
    };
    render();
    sheet.showModal();
    return true;
  }
  // A newly converted manual copy is marked dirty by the editor, even if the
  // user hasn't edited it yet. Never erase a different session's recovery.
  return {start,observe,save,remove,open,back,close,isOpen,destroy:close,
    discardCurrent:()=>editing && discard(),list:()=>clone(data),canResume:()=>!!data.draft&&!editing};
};
