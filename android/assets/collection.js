'use strict';
// Only validated local recipes, measured points and user annotations cross this boundary.
// Native connection preferences, update credentials and raw AI prompts have no fields here.
window.X8Collection=function(files,deviceBridge){
  const D=window.X8Designer, devices=['t5','lyd5'], pages=['versions','listen','room','backup'];
  const count=48;
  const need=value=>{if(!value)throw Error('invalid');};
  const shape=(obj,keys)=>need(obj&&typeof obj==='object'&&!Array.isArray(obj)&&
    Object.keys(obj).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(obj,k)));
  const int=n=>Number.isSafeInteger(n)&&n>0&&n<=8640000000000000;
  function text(s,max,optional=false){
    return typeof s==='string'&&s.length<=max&&(optional||!!s.trim())&&
      !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s)&&
      !/[\ud800-\udfff]/u.test(s);
  }
  const label=s=>text(s,64)&&!/[\r\n]/.test(s);
  const clone=v=>JSON.parse(JSON.stringify(v));
  function builtins(model){
    return window.X8Profiles.map((p,i)=>({id:'p'+i,name:p.name,preset:p}))
      .filter(p=>p.name.startsWith(model==='t5'?'T5 ':'LYD5 '));
  }
  function emptyGroup(model){
    const presets=builtins(model);
    return {next:1,versions:[],a:presets[0].id,b:presets[1].id,session:null,results:[]};
  }
  function fresh(){
    return {format:'x8-monitor-library',schema:1,t5:emptyGroup('t5'),lyd5:emptyGroup('lyd5'),
      traces:{left:null,right:null}};
  }
  function valid(data){
    shape(data,['format','schema','t5','lyd5','traces']);
    need(data.schema===1&&data.format==='x8-monitor-library');
    shape(data.traces,['left','right']);
    for(const trace of Object.values(data.traces))need(trace===null||window.X8Room.valid(trace));
    for(const m of devices){
      const g=data[m];shape(g,['next','versions','a','b','session','results']);
      need(int(g.next)&&g.next<=1000000000&&Array.isArray(g.versions)&&g.versions.length<=count);
      const ids=new Set(builtins(m).map(p=>p.id));
      let prior=g.next;
      for(const v of g.versions){
        shape(v,['id','name','note','recipe','at']);
        need(int(v.id)&&v.id<prior&&label(v.name)&&text(v.note,400,true)&&int(v.at));
        need(typeof v.recipe==='string'&&v.recipe.startsWith('X8EQ1 '+m+' ')&&
          /^X8EQ1 (t5|lyd5) [123]( [a-z_]+){1,4}$/.test(v.recipe)&&v.recipe.length<=160);
        // The cheap validator is used on every transaction. Full DSP validation runs
        // on import, migration and insertion before a recipe can enter the library.
        ids.add('v'+v.id);prior=v.id;
      }
      need(ids.has(g.a)&&ids.has(g.b)&&g.a!==g.b);
      const pair=r=>need(label(r.a)&&label(r.b)&&r.a.trim()!==r.b.trim());
      if(g.session!==null){
        shape(g.session,['a','b','heardA','heardB']);pair(g.session);
        need(typeof g.session.heardA==='boolean'&&typeof g.session.heardB==='boolean');
      }
      need(Array.isArray(g.results)&&g.results.length<=32);
      for(const r of g.results){
        shape(r,['a','b','choice','note','at']);pair(r);
        need(['a','b','tie'].includes(r.choice)&&text(r.note,400,true)&&int(r.at));
      }
    }
    need(new TextEncoder().encode(JSON.stringify(data)).length<=440*1024);
    return data;
  }
  function fromFile(data){
    valid(data);
    for(const m of devices)for(const v of data[m].versions){
      const draft=D.parse(v.recipe);need(draft.device===m&&draft.recipe===v.recipe);
    }
    return data;
  }
  function parse(raw){
    need(typeof raw==='string'&&raw.length<=1048576);
    return fromFile(JSON.parse(raw));
  }
  function append(data,draft,name,note){
    const g=data[draft.device];
    if(g.versions.length>=count)throw Error('full');
    const v={id:g.next++,name:name.trim()||draft.intents.map(k=>D.labels[k]).slice(0,2).join(' · '),
      note:note.trim(),at:Date.now(),recipe:draft.recipe};
    g.versions.unshift(v);g.b=g.a;g.a='v'+v.id;
  }
  let state={data:fresh(),undo:null,lang:'en',model:'t5',page:'versions'}, error='', locked=false;
  const persist=next=>{
    if(!files||!files.save(JSON.stringify(next)))throw Error('storage');
    state=next;error='';return true;
  };
  function failure(e){error=['storage','full','locked'].includes(e?.message)?e.message:'invalid';return false;}
  try{
    const existing=files?.load();
    if(existing){
      const s=JSON.parse(existing);shape(s,['data','undo','lang','model','page']);
      fromFile(s.data);if(s.undo!==null)fromFile(s.undo);
      need(devices.includes(s.model)&&pages.includes(s.page)&&['tr','en'].includes(s.lang));
      state=s;
    }else{
      let migrated=false;
      for(const m of devices){
        const old=deviceBridge?.getRecipe?.(m);
        if(!old)continue;
        try{
          const draft=D.parse(old);need(draft.device===m);
          append(state.data,draft,m==='t5'?'T5 · 0.10':'LYD 5 · 0.10','');migrated=true;
        }catch(e){error='legacy';}
      }
      if(migrated&&files&&!files.save(JSON.stringify(state)))error='storage';
    }
  }catch(e){locked=true;error='locked';}
  function preferences(p){
    if(locked)return failure(Error('locked'));
    try{
      const {model,page,lang}={...state,...p};
      need(devices.includes(model)&&pages.includes(page)&&['en','tr'].includes(lang));
      if(model===state.model&&page===state.page&&lang===state.lang)return true;
      return persist({...state,model,page,lang});
    }catch(e){return failure(e);}
  }
  function change(edit,props={},remember=true){
    if(locked)return failure(Error('locked'));
    try{
      const data=clone(state.data);edit(data);
      return persist({...state,...props,data:valid(data),undo:remember?state.data:state.undo});
    }catch(e){return failure(e);}
  }
  function choices(model){
    const saved=state.data[model].versions.map(v=>{
      const name='v'+v.id+' · '+v.name;
      return {name,id:'v'+v.id,preset:{...D.parse(v.recipe).preset,name}};
    });
    return [...saved,...builtins(model)];
  }
  return {
    get:()=>state, error:()=>error,locked:()=>locked,preferences,choices,parse,
    exportData:()=>JSON.stringify(state.data),
    latest:model=>state.data[model].versions[0]?.recipe||'',
    add:(recipe,name='',note='')=>{
      try{
        const draft=D.parse(recipe);
        return change(d=>append(d,draft,name,note),{model:draft.device,page:'versions'});
      }catch(e){return failure(e);}
    },
    edit:(model,id,name,note)=>change(d=>{
      const v=d[model].versions.find(v=>v.id===id);need(v);
      v.name=name.trim();v.note=note.trim();
    }),
    remove:(model,id)=>change(d=>{
      const g=d[model],index=g.versions.findIndex(v=>v.id===id);need(index>=0);
      g.versions.splice(index,1);
      const options=[...g.versions.map(v=>'v'+v.id),...builtins(model).map(x=>x.id)];
      if(!options.includes(g.a))g.a=options.find(k=>k!==g.b);
      if(!options.includes(g.b))g.b=options.find(k=>k!==g.a);
    }),
    pair:(model,a,b)=>change(d=>{d[model].a=a;d[model].b=b;},{},false),
    listen:(model,session,results)=>change(d=>{
      d[model].session=clone(session);d[model].results=clone(results);
    }),
    trace:(channel,points)=>change(d=>{
      need(['left','right'].includes(channel));d.traces[channel]=clone(points);
    }),
    restore(data,replaceDamaged=false){
      if(!locked)return change(d=>Object.assign(d,fromFile(clone(data))));
      if(!replaceDamaged)return failure(Error('locked'));
      try{
        const next=fromFile(clone(data));
        persist({...state,data:next,undo:null});
        locked=false;return true;
      }catch(e){return failure(e);}
    },
    undo:()=>{
      try{
        need(!locked&&state.undo);
        return persist({...state,data:state.undo,undo:null});
      }catch(e){return failure(e);}
    }
  };
};
