// Offline EQ suggestions. Inputs are a validated manual draft and tonal goals.
// This module has no microphone, file, network, playback or device interface.
(function (w) {
  'use strict';
  const E = w.X8CurveEditor, D = w.X8Designer;
  const shape = (filters, rate) => w.X8EQ.response({preamp:0, filters}, rate);
  const ticks = db => Math.round(db * 10);

  function read(doc, device, rate) {
    const snapshot = E.snapshot({doc, selected:0, axis:'gain'});
    if (!snapshot || !['lyd5','t5'].includes(device)) throw Error('invalid');
    const active = snapshot.doc.filters.filter(f => !f.off);
    const validRate = Number.isInteger(rate) && rate >= 8000 && rate <= 192000;
    const model = validRate ? shape(active, rate) : null;
    return {draft:snapshot.doc, model:model?.points.length ? model : null};
  }

  function inspect({doc, device, rate}) {
    const {draft, model} = read(doc, device, rate);
    const anchors = [120, device === 'lyd5' ? 2200 : 2400, 8000];
    return {
      peakDb:model?.peakDb ?? null, peakHz:model?.peakHz ?? null,
      values:anchors.map(hz => ({hz, db:model?.gainAt(hz) ?? null})),
      marginDb:model ? -(model.peakDb + draft.preamp) || 0 : null,
      requiredTrimDb:E.requiredTenths(draft) / 10
    };
  }

  // Compare the combined curves across half an octave. A narrow spike or the
  // tail of an unrelated filter alone cannot stand in for broad coverage.
  // The reference includes neighbouring requested bands so reapplying a
  // complete recipe, including the two opposing T5 vocal peaks, is a no-op.
  function adjustment(row, model, reference) {
    const {target, requested} = row;
    const direction = Math.sign(requested);
    const before = model?.gainAt(target) ?? null;
    if (before === null) return {before, delta:0, reason:'range', skip:true};
    let covered = 1, samples = 0, distance = 0;
    for (let i = -2; i <= 2; i++) {
      const hz = target * 2 ** (i / 8);
      const actual = model.gainAt(hz), desired = reference.gainAt(hz);
      if (actual === null || desired === null) continue;
      distance = Math.max(distance, Math.abs(desired - actual));
      // Ignore nulls where a second requested change cancels this one.
      if (direction * desired < .05) continue;
      samples++;
      covered = Math.min(covered, Math.max(0, actual / desired));
    }
    // A fully masked component (e.g. punch inside a bass cut) still belongs
    // in a new recipe. Do not add it again to a matching combined curve.
    if (!samples) covered = distance < .05 ? 1 : 0;
    // Never reverse the requested direction or ask for more than the profile
    // step. Cap any extra emphasis at the centre to three 0.1 dB steps, even if
    // the shoulders of a high-Q peak would otherwise call for much more.
    const size = Math.abs(requested);
    const step = Math.min(ticks(size * (1 - covered)),
      Math.max(0, Math.floor((size + .3 - direction * before) * 10 + 1e-8)));
    const delta = step ? direction * step / 10 : 0;
    return {before, delta, reason:!step ? 'met' : delta === requested ? 'full' : 'reduced',
      skip:!step};
  }

  // Assign a destination only once per row, before the listener chooses a
  // subset. The editor separately checks the selected subset's band count,
  // gain, PCM range and full preamp requirement before permitting adoption.
  function assign(rows, filters) {
    const free = new Set(filters.map((_,i) => i).filter(i => filters[i].type === 4 && !filters[i].off));
    function use(r, i) {
      free.delete(i);
      r.index = i;
      const old = filters[i];
      if (old.gain !== 0) r.band = {...old, gain:(ticks(old.gain) + ticks(r.delta)) / 10};
    }
    for (const r of rows) {
      const exact = [...free].filter(i => filters[i].fc === r.target);
      const i = exact.find(i => filters[i].q === r.band.q) ?? exact[0];
      if (i !== undefined) use(r, i);
    }
    let needed = filters.length + rows.filter(r => r.index < 0).length - 10;
    for (const r of rows.filter(r => r.index < 0)) {
      if (needed <= 0 && filters.length !== 1) break;
      const i = [...free].find(i => filters[i].gain === 0);
      if (i === undefined) break;
      use(r, i);
      needed--;
    }
    if (needed <= 0) return;
    const pairs = [];
    for (const r of rows.filter(r => r.index < 0)) for (const i of free) {
      const distance = Math.abs(Math.log2(filters[i].fc / r.target));
      if (distance <= .25 && filters[i].q <= 2) pairs.push({r, i, distance});
    }
    for (const {r,i} of pairs.sort((a,b) => a.distance - b.distance)) {
      if (needed <= 0) break;
      if (r.index < 0 && free.has(i)) { use(r, i); needed--; }
    }
  }

  function propose({doc, device, goals, strength, rate}) {
    const {draft, model} = read(doc, device, rate);
    const target = D.create(device, goals, strength).preset;
    const reference = model && shape(target.filters.filter(f => f.fc < rate / 2), rate);
    const rows = goals.flatMap(key => D.create(device, [key], strength).preset.filters.map(f => {
      const row = {key, target:f.fc, requested:f.gain, index:-1};
      const change = adjustment(row, model, reference);
      return {...row, ...change, band:{type:4, fc:f.fc, q:f.q, gain:change.delta}};
    })).sort((a,b) => a.target - b.target);
    assign(rows.filter(r => !r.skip), draft.filters);
    return rows;
  }
  w.X8EQAdvisor = Object.freeze({inspect, propose});
})(window);
