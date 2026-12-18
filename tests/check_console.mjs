// Run against the exact bytes embedded in the standalone demo, offline.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const path = process.argv[2] || 'build/X8-Recovery-Lab.html';
const html = readFileSync(path,'utf8');
const blob = html.match(/atob\('([A-Za-z0-9+/=]+)'\)/);
assert(blob, 'missing local WebAssembly payload');
const module = new WebAssembly.Module(Buffer.from(blob[1],'base64'));
assert.deepEqual(WebAssembly.Module.imports(module),[]);
const api = new WebAssembly.Instance(module,{}).exports;
const fields = () => Array.from({length:8},(_,i)=>api.read(i)>>>0);

function replay(sequence) {
    api.init();
    for(const n of sequence) assert.equal(api.act(n),1);
    return fields();
}
const scenarios = [
    [[2,4,1,3], [4,0,0,1,2,0]],
    [[2,3,1,4,1,3], [4,0,0,1,3,2]],
    [[2,3,1,4,1,5,1], [0,2,2,0,4,3]],
    [[2,3,13], [0,2,2,0,2,0]],
    [[1,3,7,11], [4,0,0,0,1,0]],
    [[1,3,7,8,9], [4,0,0,4,1,0]]
];
for (const [sequence,expected] of scenarios)
    assert.deepEqual(replay(sequence).slice(0,6),expected);

let traces=0, rejected=0;
function check(sequence) {
    const before=replay(sequence);
    traces++;
    const [phase,active,preferred,gate,,excluded]=before;
    if (phase!==4) assert.equal(gate,0);
    if (gate===5) assert.equal(sequence.at(-1),10);
    if (phase===4) assert.equal(active,preferred);
    if (active<2) assert.equal(excluded & (1<<active),0);
    if (preferred<2) assert.equal(excluded & (1<<preferred),0);
    if (sequence.length===7) return before;
    const allowed=[];
    for(let n=1;n<=13;n++) {
        if(api.can(n)) { allowed.push(n); continue; }
        assert.equal(api.act(n),0);
        assert.deepEqual(fields(),before);
        rejected++;
    }
    for(const n of allowed) {
        const next=check([...sequence,n]);
        assert.equal(next[5] & excluded,excluded);
        if(n===1 || n===6) {
            assert.equal(next[3],0);
            if(phase===1 || (phase===5 && preferred===active))
                assert(next[5] & (1<<active),'confirmed failure must be excluded');
            if(phase===2) assert.equal(next[2],preferred);
        }
    }
    return before;
}
// The recursion returns the pre-action state at every level.
check([]);
console.log('PASS  WebAssembly, zero imports, six presets, '+traces+
            ' valid prefixes through depth 7, '+rejected+' rejected actions without visible state changes.');
