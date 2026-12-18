// Run the same freestanding module from the build or the standalone page.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const input = readFileSync(process.argv[2] || new URL('../build/startup.wasm', import.meta.url));
const payloads = input.subarray(0, 4).equals(Buffer.from([0, 97, 115, 109]))
  ? [input]
  : Array.from(input.toString('utf8').matchAll(/AGFzbQ[A-Za-z0-9+/]*={0,2}/g),
               m => Buffer.from(m[0], 'base64'));
const modules = payloads.filter(b => WebAssembly.validate(b)).map(b => new WebAssembly.Module(b));
assert.equal(modules.length, 1, 'Expected one WebAssembly module');
const [module] = modules;
assert.deepEqual(WebAssembly.Module.imports(module), [], 'Unexpected imports');
const {start, advance, read} = new WebAssembly.Instance(module, {}).exports;
for (const fn of [start, advance, read]) assert.equal(typeof fn, 'function');

const IDLE=0, ACTIVE=1, FAILED=2, MUTED=3, RESCUE=4, CORRUPT=5, ERROR=6;
const A=0, B=1, NONE=2;
const ARM=1, INHIBITED=2, CLOCK=3, PANEL=4, DSP=5, HEALTH=6, STALE=7, TIMEOUT=8,
      REJECTED=9, WATCHDOG=10, LOST=11, READY=12, NO_COPY=13, BAD_JOURNAL=14, INVALID=15;
const fields = ['status','slot','ms','attempt','stage','event','excluded','guard',
                'epoch','stale','failures','elapsed','budget','eventStage'];
const snapshot = () => Object.fromEntries(fields.map((name, i) => [name, read(i) >>> 0]));
function freeze(status) {
  const before = snapshot();
  assert.equal(before.status, status);
  for (let i = 0; i < 3; i++) {
    assert.equal(advance(), status);
    assert.deepEqual(snapshot(), before, 'Terminal state changed without a new start');
  }
}

freeze(IDLE);
for (const i of [14, 255, -1, 0x80000000]) assert.equal(read(i) >>> 0, 0xffffffff);

// Each row specifies [event, elapsed ms within this attempt]. Failed B can
// only be followed by A. If A fails as well, the next reset leads to rescue.
const begin = [[ARM, 0], [INHIBITED, 50], [CLOCK, 150]];
const drivers = [[PANEL, 300], [DSP, 400]];
const finish = [[HEALTH, 1000], [HEALTH, 2000], [READY, 3000]];
const late = [STALE, 200];
const resetGap = 25;  // Synthetic time between failed handoff and cold restart.
const healthy = [...begin, ...drivers, ...finish];
const fallback = [...begin, late, ...drivers, ...finish];
const panelTimeout = [...begin, [TIMEOUT, 451]];
const noInhibit = [[ARM, 0], [TIMEOUT, 151]];
const cases = [
  [healthy],                                                // 0 clean B
  [panelTimeout, fallback],                                 // 1 lost panel
  [[...begin.slice(0, 2), [TIMEOUT, 301]], fallback],       // 2 lost clock
  [[...begin, drivers[0], [REJECTED, 400]], fallback],      // 3 DSP rejection
  [[...begin, ...drivers, [WATCHDOG, 1401]], fallback],      // 4 missing CPU
  [fallback],                                               // 5 obsolete reply on B
  [[...begin, ...drivers, finish[0], [LOST, 1100]], fallback], // 6 inhibit lost
  [panelTimeout, [...begin, late, [TIMEOUT, 451]]],         // 7 both fail
  [],                                                       // 8 corrupt journal
  [noInhibit, noInhibit],                                   // 9 no inhibit on either
];

function run(scenario) {
  let result = start(scenario), ms = 0, epoch = 0, failures = 0, stale = 0;
  let terminal = CORRUPT;
  const trace = [];
  for (const [i, attempt] of cases[scenario].entries()) {
    const slot = i === 0 ? B : A;
    let expectedStage = 1, origin = 0;
    for (const [event, elapsed] of attempt) {
      const s = snapshot();
      const label = 'case ' + scenario + ', attempt ' + (i + 1) + ', event ' + event;
      trace.push(s);
      assert.equal(result, s.status, label);
      assert.equal(s.event, event, label);
      assert.equal(s.attempt, i + 1, label);
      assert.equal(s.slot, slot, label);
      assert.equal(s.excluded, i === 0 ? 0 : 2, label);
      assert(s.ms >= ms, label);
      if (event === ARM) {
        assert.equal(s.ms, i === 0 ? 0 : ms + resetGap, label);
        assert(s.epoch > epoch, label);
        epoch = s.epoch;
        origin = s.ms;
      }
      assert.equal(s.epoch, epoch, label);
      assert.equal(s.elapsed, elapsed, label);
      assert.equal(s.ms - origin, elapsed, label);
      ms = s.ms;
      const failure = [TIMEOUT, REJECTED, WATCHDOG, LOST].includes(event);
      if (failure) failures++;
      if (event === STALE) stale++;
      assert.equal(s.failures, failures, label);
      assert.equal(s.stale, stale, label);
      assert.equal(s.guard, Number(event === READY), label);
      assert.equal(s.status, failure ? FAILED : event === READY ? MUTED : ACTIVE, label);
      if (event !== ARM) assert.equal(s.eventStage, expectedStage, label);
      if ([INHIBITED, CLOCK, PANEL, DSP, READY].includes(event)) expectedStage++;
      assert.equal(s.stage, expectedStage, label);
      const budget = s.status === ACTIVE ? [0, 150, 250, 300, 200, 1000][expectedStage] : 0;
      assert.equal(s.budget, budget, label);
      if (event === READY) terminal = MUTED;
      else result = advance();
    }
  }
  if (terminal !== MUTED) {
    const s = snapshot();
    trace.push(s);
    const bad = scenario === 8;
    terminal = bad ? CORRUPT : RESCUE;
    assert.equal(result, terminal);
    assert.equal(s.event, bad ? BAD_JOURNAL : NO_COPY);
    assert.equal(s.excluded, bad ? 255 : 3);
    assert.equal(s.failures, bad ? 0 : 2);
    assert.equal(s.attempt, bad ? 0 : 2);
    assert.equal(s.stale, stale);
    assert.equal(s.slot, NONE);
    assert.equal(s.guard, 0);
    assert.equal(s.ms, bad ? 0 : ms + resetGap);
    assert.equal(s.budget, 0);
  }
  freeze(terminal);
  return trace;
}

// Compare every new complete run with its reference, including counters and
// timer state. Replay from every terminal outcome and every interrupted prefix.
const reference = cases.map((_, i) => run(i));
for (let first = 0; first < cases.length; first++) {
  for (let next = 0; next < cases.length; next++) {
    run(first);
    assert.deepEqual(run(next), reference[next]);
  }
}
let resets = 0;
for (const [id, trace] of reference.entries()) {
  for (let prefix = 0; prefix < trace.length - 1; prefix++) {
    start(id);
    for (let i = 0; i < prefix; i++) advance();
    assert.deepEqual(snapshot(), trace[prefix]);
    assert.deepEqual(run(0), reference[0]);
    resets++;
  }
}
const invalid = [-1, 10, 11, 255, 256, 65536, 0x7fffffff, 0x80000000];
for (const choice of invalid) {
  assert.equal(start(choice), ERROR);
  assert.equal(read(1), NONE);
  assert.equal(read(3), 0);
  assert.equal(read(5), INVALID);
  assert.equal(read(6), 255);
  assert.equal(read(7), 0);
  assert.equal(read(8), 0);
  freeze(ERROR);
  assert.deepEqual(run(0), reference[0]);
}
console.log('PASS  Offline startup ABI, zero imports, 10 timed traces, stale replies, one-failure exclusion and rescue');
console.log('PASS  100 scenario transitions, ' + resets + ' interrupted prefixes and ' + invalid.length + ' invalid choices');
