/* Local, illustrative magnitude preview. No device I/O or fitting to measured hardware.
 * RBJ prototypes and bilinear substitution: https://www.w3.org/TR/audio-eq-cookbook/
 * Q-based shelves, unity-peak band-pass, bilinear first-order LP/HP. Actual stock
 * behavior, automatic preamp compensation and bypass state can differ.
 */
(function (host) {
  'use strict';
  const names = ['LOW_PASS', 'HIGH_PASS', 'BAND_PASS', 'NOTCH', 'PEAKING',
    'LOW_SHELF', 'HIGH_SHELF', 'ALL_PASS', 'LPF_1ST', 'HPF_1ST', 'BYPASS'];
  const floorDb = -160;
  const validDb = n => Number.isFinite(n) && Math.abs(n) <= 120;
  const sq = x => x * x;
  const number = x => typeof x === 'number' ? x :
    (typeof x === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x.trim())
      ? Number(x) : NaN);

  // Evaluate the analog prototype at s = j*tan(pi*f/Fs)/tan(pi*fc/Fs).
  // Squared magnitudes avoid subtracting almost equal z-plane coefficients
  // at the bottom of the frequency range. Sum dB only after taking each ratio.
  function section(t, center, q, gain) {
    const A = Math.pow(10, gain / 40);
    return function (warped) {
      const x = warped / center, x2 = x * x, r = sq(1 - x2);
      if (t === 8) return 1 / (1 + x2);
      if (t === 9) return x2 / (1 + x2);
      const d = sq(x / q);
      switch (t) {
        case 0: return 1 / (r + d);
        case 1: return x2 * x2 / (r + d);
        case 2: return d / (r + d);
        case 3: return r / (r + d);
        case 4: return (r + sq(A) * d) / (r + d / sq(A));
        case 5: return sq(A) * (sq(A - x2) + A * d) / (sq(1 - A * x2) + A * d);
        case 6: return sq(A) * (sq(1 - A * x2) + A * d) / (sq(A - x2) + A * d);
        default: return NaN;
      }
    };
  }

  function response(preset, rate) {
    const unsupported = [];
    const preamp = number(preset && typeof preset === 'object' ? preset.preamp : null);
    const preampDb = validDb(preamp) ? preamp : null;
    function reject(reason) {
      if (reason) unsupported.push(reason);
      return {points: [], peakDb: null, peakHz: null, unsupported, preampDb};
    }
    const fs = number(rate);
    if (!Number.isFinite(fs) || fs < 8000 || fs > 768000) return reject('Missing or unsupported sample rate');
    if (preampDb === null) return reject('Missing or unsupported preamp');
    let filters = preset.filters;
    if (typeof filters === 'string' && filters.length <= 262144) {
      try { filters = JSON.parse(filters); } catch (_) { return reject('Invalid filter data'); }
    }
    if (!Array.isArray(filters)) return reject('Filter list unavailable');
    if (filters.length > 128) return reject('Too many filters for preview');

    const upper = Math.min(20000, 0.49 * fs);
    const warp = f => Math.tan(Math.PI * f / fs);
    const freqs = new Set([20, upper]);
    const chain = [];
    for (let i = 0; i < filters.length; i++) {
      const f = filters[i];
      const error = label => unsupported.push('Filter ' + (i + 1) + ' · ' + label);
      if (!f || typeof f !== 'object') { error('invalid data'); continue; }
      const t = typeof f.type === 'string' && !Number.isFinite(number(f.type))
        ? names.indexOf(f.type.trim().toUpperCase()) : number(f.type);
      if (!Number.isInteger(t) || t < 0 || t >= names.length) { error('unknown type'); continue; }
      if (t === 10) continue;
      const fc = number(f.fc), q = number(f.q), gain = number(f.gain);
      if (!(fc >= 0.01 && fc < fs / 2)) { error('check frequency and sample rate'); continue; }
      if (t < 8 && !(q >= 0.0001 && q <= 10000)) { error('missing or invalid Q'); continue; }
      if (t >= 4 && t <= 6 && !validDb(gain)) { error('missing or invalid gain'); continue; }
      if (t === 7) continue; // All-pass affects phase alone.
      if (fc >= 20 && fc <= upper) freqs.add(fc);
      chain.push(section(t, warp(fc), q, gain));
    }
    if (unsupported.length) return reject();

    // Include exact filter centers and refine the strongest sampled maximum.
    // This is a plot, not a bound on transients, intersample peaks or SPL.
    function at(hz) {
      const warped = warp(hz);
      let db = preampDb;
      for (const magnitude2 of chain) {
        const m = magnitude2(warped);
        if (m === 0) return floorDb;
        db += 10 * Math.log10(m);
      }
      return Math.max(floorDb, db);
    }
    for (let i = 1; i < 512; i++) freqs.add(20 * Math.pow(upper / 20, i / 512));
    const points = Array.from(freqs).sort((a,b) => a-b).map(f => [f, at(f)]);
    let best = 0;
    for (let i = 0; i < points.length; i++) {
      if (!Number.isFinite(points[i][1])) return reject('Unstable filter calculation');
      if (points[i][1] > points[best][1]) best = i;
    }
    let [peakHz, peakDb] = points[best];
    if (best > 0 && best + 1 < points.length) {
      let lo = points[best-1][0], hi = points[best+1][0];
      for (let i = 0; i < 26; i++) {
        const l = (2*lo+hi)/3, r = (lo+2*hi)/3;
        if (at(l) < at(r)) lo = l;
        else hi = r;
      }
      const hz = (lo+hi)/2, db = at(hz);
      if (Number.isFinite(db) && db > peakDb + 1e-10) {
        points.splice(hz < peakHz ? best : best+1, 0, [hz, db]);
        peakHz = hz;
        peakDb = db;
      }
    }
    const gainAt = hz => Number.isFinite(hz) && hz >= 20 && hz <= upper ? at(hz) : null;
    return {points, peakDb, peakHz, unsupported, preampDb, gainAt};
  }
  host.X8EQ = Object.freeze({response});
})(window);
