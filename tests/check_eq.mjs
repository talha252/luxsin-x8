// Dependency-free numerical regression tests for the exact browser asset.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = {window:{}};
vm.runInNewContext(readFileSync(new URL('../android/assets/eq.js', import.meta.url),'utf8'),context);
const {response} = context.window.X8EQ;
const approx = (a,b,eps=1e-8) => assert(Math.abs(a-b) < eps, a + ' vs ' + b);
const curve = (filters, preamp=0, rate=48000) => response({preamp, filters},rate);
const calc = (c,hz) => c.points.find(([h]) => h === hz)[1];
const band = (type, gain=6, q=1, fc=1000) => ({type,gain,q,fc});
const filters = [band('PEAKING'),band(4,4,1,1400)];
const mixed = curve(filters);
assert.equal(mixed.unsupported.length,0);
approx(mixed.peakDb,8.99177,0.0001);
approx(mixed.peakHz,1117,0.5);
approx(mixed.gainAt(mixed.peakHz),mixed.peakDb);
approx(mixed.gainAt(1000),calc(mixed,1000));
approx(curve(filters,-6,96000).gainAt(1117),2.99708686015);
assert.equal(mixed.gainAt(20001),null);
assert.equal(mixed.gainAt(19),null);
assert.equal(mixed.gainAt(NaN),null);
approx(curve(filters,-6).peakDb, mixed.peakDb-6);
assert.equal(curve(filters,-6).preampDb,-6);
assert.equal(mixed.points[0][0],20);
assert.equal(mixed.points.at(-1)[0],20000);
assert.equal(Math.max(...mixed.points.map(p=>p[1])), mixed.peakDb);
assert(mixed.points.every(([x,y],i)=>Number.isFinite(y) && (i===0 || x>mixed.points[i-1][0])));
assert.equal(curve([],0,32000).points.at(-1)[0],15680);
assert.equal(curve([],0,8000).points.at(-1)[0],3920);
assert.equal(curve([{type:'BYPASS'}],-7).peakDb,-7);
assert.equal(curve([band(7)],-7).peakDb,-7);
assert.equal(curve([],0).peakDb,0);
assert.equal(curve([{type:10}]).peakDb,0);
assert.equal(curve([band(3)],0).points.find(x=>x[0]===1000)[1],-160);
assert.equal(calc(curve([band(2)]),1000),0);
for (const t of [0,1,8,9]) approx(calc(curve([band(t,0,Math.SQRT1_2)]),1000),-3.01029995664);
for (const t of [5,6]) approx(calc(curve([band(t)]),1000),3);
for (const t of ['LOW_SHELF','HIGH_SHELF','PEAKING']) {
  const cancelled = curve([band(t,-8),band(t,8)]);
  assert(cancelled.points.every(([,db]) => Math.abs(db)<1e-8));
}
const stock = response({preamp:'-3',autoPre:1,filters:JSON.stringify([{type:'4',fc:'125',gain:'7',q:'0.707'}])},'48000');
approx(stock.peakDb,4);
approx(stock.peakHz,125);
for (const bad of [
  response(null,48000), response({},48000), response({filters:[]},48000),
  response({preamp:null,filters:[]},48000),response({preamp:false,filters:[]},48000),
  curve('invalid'),curve(undefined), curve([null]),curve([band(15)]),
  curve([{},band('NONSENSE')]),curve([band(4,Infinity)]),curve([band(4,0,0)]),
  curve([band(4,6,1,24000)]),curve([band(4,6,1,-1)]),curve([band(4,'')]),
  curve([{type:'PEAKING',fc:1000,gain:3}]),curve([{type:5,fc:1000,q:1}]),
  curve([band(4),band(11)]),curve([],0,0),curve([],0,'DSD'),curve([],0,Infinity),
  curve(new Array(129).fill(band('BYPASS')))]) {
  assert.equal(bad.points.length,0);
  assert.equal(bad.peakDb,null);
  assert.equal(bad.peakHz,null);
  assert(bad.unsupported.length>0);
}
// Independent check against the engineering guide's normalized z-domain biquads.
function rbj(band, f) {
  const A = 10**(band.gain/40), w0=2*Math.PI*band.fc/48000, alpha=Math.sin(w0)/(2*band.q);
  const w=2*Math.PI*f/48000;
  const len=(d)=> Math.hypot(1+d-2*Math.cos(w0)*Math.cos(w)+(1-d)*Math.cos(2*w),
                            2*Math.cos(w0)*Math.sin(w)-(1-d)*Math.sin(2*w));
  return 20*Math.log10(len(alpha*A)/len(alpha/A));
}
for(const [f,d] of mixed.points) approx(d,rbj(filters[0],f)+rbj(filters[1],f),1e-8);
for(const f of [20,60,440,1118,4600,19999]) approx(mixed.gainAt(f),rbj(filters[0],f)+rbj(filters[1],f),1e-8);
console.log('PASS  X8EQ · all 11 types, invalid data, preamp, encoded presets and independent RBJ check');
console.log('PASS  +'+mixed.peakDb.toFixed(4)+' dB at '+mixed.peakHz.toFixed(2)+' Hz · '+mixed.points.length+' points');
