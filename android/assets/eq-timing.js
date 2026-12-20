// One bounded in-memory window per X8 connection. No addresses, curves or
// device clock timestamps. Instrumentation never initiates a transport call.
'use strict';
window.X8EQTiming=function(){
  const samples=[], limit=64;
  const clock=()=>window.performance.now();
  const validMs=n=>Number.isFinite(n)&&n>=0&&n<=99999;
  const nativeMs=n=>Number.isInteger(n)&&validMs(n)?n:null;
  function start(releasedAt){
    const dispatch=clock();
    return {dispatch,release:Number.isFinite(releasedAt)&&releasedAt>=0&&validMs(dispatch-releasedAt)?
      dispatch-releasedAt:null};
  }
  function record(mark,outcome,metrics,received=clock()){
    if(!mark)return;
    const roundTrip=received-mark.dispatch;
    // A readback confirms the bank and saved selection, not audible latency.
    // Failed and cancelled attempts only contribute to the outcome counters.
    const ok=outcome==='sent';
    const sample={
      ok,timeout:outcome==='timeout'||metrics?.timeout===true,
      interrupted:outcome==='interrupted',lost:metrics?.lostReply===true,
      mismatch:outcome==='mismatch'||metrics?.mismatch===true
    };
    if(ok){
      if(validMs(roundTrip)){
        sample.roundTrip=roundTrip;
        if(mark.release!==null){
          sample.release=mark.release;
          sample.total=mark.release+roundTrip;
        }
      }
      if(metrics?.readbackOk===true){
        sample.preflight=nativeMs(metrics.preflightMs);
        sample.write=nativeMs(metrics.writeMs);
        sample.readback=nativeMs(metrics.readbackMs);
      }
    }
    if(samples.length===limit)samples.shift();
    samples.push(sample);
  }
  function series(key){
    const times=samples.map(item=>item[key]).filter(validMs).sort((a,b)=>a-b);
    const count=times.length;
    if(!count)return {count,median:null,p95:null};
    const middle=count>>1;
    return {count,median:Math.round((times[middle]+times[(count-1)>>1])/2),
      p95:Math.round(times[Math.ceil(.95*count)-1])};
  }
  function summary(){
    const data={count:samples.length,limit};
    for(const k of ['ok','timeout','lost','mismatch','interrupted'])
      data[k]=samples.filter(row=>row[k]).length;
    for(const k of ['total','release','roundTrip','preflight','write','readback'])
      data[k]=series(k);
    return data;
  }
  return {start,record,summary};
};
