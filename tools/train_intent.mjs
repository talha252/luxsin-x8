// Deterministic supervised text classification. Node 20+, no runtime dependencies.
import {readFileSync, writeFileSync} from 'node:fs';
const input = new URL('intent-corpus.json',import.meta.url);
const target = new URL('../android/assets/intent.js',import.meta.url);
const corpus = JSON.parse(readFileSync(input,'utf8'));

// The same tokenizer and preprocessing run both in training and on the phone.
function fold(text) {
  return text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/ı/g,'i')
    .replace(/[’']/g,'').replace(/[-–—]/g,' ').replace(/[^\S\n]+/g,' ').trim();
}
function tokens(s) {
  return s.replace(/^az (?=(?:bas|tiz|vokal))/,'less ').replace(/\bdaha az\b/g,'less').replace(/\bdaha fazla\b/g,'more')
    .replace(/\b(?:a|an|the|my|our|me|are|is|it|feel|feels|to|would|like|want|some|please|make|give|can|you|could|bit|slightly|little|just|much more|slight|touch of|more of|for|i|id|biraz|bir|daha|olsun|istiyorum|isterim|lutfen|sanki|hafif|yap|bana|misin|musun)\b/g,' ')
    .replace(/\b(?:baslar(?:i|in|ini|dan|a)?|bas(?:i|in|ini|tan|ta|a))\b/g,'bas')
    .replace(/\bvokal(?:ler(?:i|in|ini|de|e)?|i|ini|in|e|de)\b/g,'vokal')
    .replace(/\btiz(?:ler(?:i|in|ini|de|e)?|i|ini|in|e|de)\b/g,'tiz')
    .replace(/\b(vocal|voice|singer|drum|sound)s\b/g,'$1')
    .replace(/\b(artir|arttir|yukselt|azalt|indir|dusur|ac|kis|ekle|guclendir|netlestir|yumusat|one cikar|vurgula|geri cek)(?:in|un|sin|sun|alim|elim|abilir|ebilir|ir|er|ar)\b/g,'$1')
    .replace(/\b(?:sesleri|seslerini|sesler|sesi|sesini)\b/g,'ses')
    .replace(/\b(?:sicakligi|sicakligin)\b/g,'sicaklik')
    .match(/[a-z]+/g)||[];
}
function features(words) {
  const out = new Set(words);
  for(let i=1;i<words.length;i++)out.add(words[i-1]+' '+words[i]);
  return out;
}
function train() {
  const prototypes=new Map(), labels=Object.keys(corpus.examples);
  const counts=new Map();
  for(const key of labels) {
    const [axis,dir]=key.split('_');
    const phrases=[...corpus.examples[key]];
    const turkishNouns={bass:'bas',vocal:'vokal',treble:'tiz',warmth:'sıcaklık',sibilance:'s sesleri',punch:'vuruculuk'};
    const nouns=corpus.targets[axis],mods=corpus.directions[dir];
    for(const [ni,noun] of nouns.entries())for(const [mi,modifier] of mods.entries()){
      const tr=ni>=nouns.indexOf(turkishNouns[axis]);
      if(tr!==(mi>=mods.indexOf(dir==='up'?'daha fazla':'daha az')))continue;
      // Bare "az" and "fazla" after a noun state a perceived excess or lack.
      if(!['az','fazla'].includes(modifier))phrases.push(modifier+' '+noun);
      phrases.push(noun+' '+modifier);
    }
    for(const text of phrases){
      const terms=tokens(fold(text));
      if(!terms.length)throw Error(text);
      const name=terms.join(' ');
      if(prototypes.has(name)){
        if(prototypes.get(name)!==key)throw Error('Conflicting label '+name);
        continue;
      }
      prototypes.set(name,key);
      for(const f of features(terms)) counts.set(f,(counts.get(f)||0)+1);
    }
  }
  const vocab=Object.create(null);
  for(const [name,count] of counts) {
    const idf=1+Math.log((prototypes.size+1)/(count+1));
    // Downweight bigrams to tolerate conversational word order.
    vocab[name]=Math.round(100*idf*(name.includes(' ')?0.23:1));
  }
  const groups=labels.map(key=>[...prototypes].filter(p=>p[1]===key).map(p=>p[0]));
  return {labels,vocab,groups};
}
function install(target,model) {
  const {labels,groups}=model;
  const vocab=new Map(Object.entries(model.vocab));
  function vector(words) {
    const v=new Map();
    let sum=0;
    for(const key of features(words)){
      const w=vocab.get(key)??(key.includes(' ')?85:340);
      v.set(key,w);
      sum+=w*w;
    }
    return [v,Math.sqrt(sum)];
  }
  // Precompute the fitted labelled neighbors only on the first request.
  let index;
  function classify(words) {
    if(!index)index=groups.map(group=>group.map(text=>vector(text.split(' '))));
    const [input,norm]=vector(words);
    const ranking=index.map((group,i)=>{
      const nearest=[0,0,0];
      for(const [row,n] of group){
        let dot=0;
        for(const [f,x] of row)dot+=x*(input.get(f)||0);
        const sim=dot/(n*norm);
        if(sim>nearest[2]){
          nearest[2]=sim;
          nearest.sort((a,b)=>b-a);
        }
      }
      return {label:labels[i],cosine:nearest[0],score:nearest[0]*.8+nearest[1]*.12+nearest[2]*.08};
    }).sort((a,b)=>b.score-a.score);
    const [a,b]=ranking;
    if(a.cosine<.64)return 'unknown';
    if(a.score-b.score<.065)return 'ambiguous';
    return a.label;
  }
  const reject=error=>({intents:[],error});
  const control=/\b(?:volume|db|hz|khz|preamp|mute|unmute|gain|output|input|firmware|reset|delete|play|stop|power|turn off|turn on|switch|preset|save|apply|set|ses seviyesi|sustur|cihazi|kapat|kaydet|sil|uygula|degistir)\b/;
  const negative=/\b(?:dont|never|no|not|without|avoid|except|nor|neither|degil|istemiyorum|olmasin|yapma|atma|arttir?ma\w*|artirma\w*|azaltma\w*|dusurme\w*|yukseltme\w*|ekleme\w*|kisma\w*|acma\w*|kesme\w*|verme\w*|dokunma\w*|degistirme\w*|koru\w*|aynen|unchanged|keep|leave|skip|same|rather|instead|or|veya|ya da|kalsin)\b/;
  function predict(text){
    if(typeof text!=='string'||!text.trim()||text.length>320)return reject('unknown');
    const input=fold(text).replaceAll('\n',',').replace(/\b(?:t\s*5|lyd\s*5|x\s*8)\b/g,'');
    if(control.test(input)||/[0-9<>{}]/.test(input))return reject('unknown');
    const parts=input.split(/[,;.!?&+\n]|\b(?:and|but|also|plus|ve|ama|bir de|ancak|ayrica|with(?= (?:a bit |a little )?(?:more|less|softer|clearer|lower|extra|warmer|stronger)))\b/);
    const selected=new Map(),protectedAxes=new Set();
    for(const part of parts) {
      const s=part.trim();
      if(!s)continue;
      if(/^(?:(?:keep|leave) (?:the )?[a-z]+ (?:unchanged|as is|alone|the same)|[a-z]+ (?:aynen )?kalsin|[a-z]+ dokunma)$/.test(s)){
        const word=tokens(s).find(w=>['bass','bas','tiz','treble','vocals','vocal','vokal'].includes(w));
        if(!word)return reject('ambiguous');
        protectedAxes.add(({bas:'bass',tiz:'treble',vokal:'vocal'})[word]||word);
        continue;
      }
      if(negative.test(s))return reject('ambiguous');
      const words=tokens(s);
      if(!words.length)continue;
      if(words.length>19)return reject('unknown');
      if(/\b(?:more|boost|increase|raise|add|arttir|artir|yukselt)\b/.test(words.join(' '))&&
          /\b(?:less|reduce|cut|decrease|lower|azalt|dusur|kis)\b/.test(words.join(' ')))return reject('conflict');
      // Do not force a one-sided intent to explain its unsupported inverse.
      const phrase=words.join(' ');
      if(/\b(?:punch|punchy|punchier|impact|kick|slam|vurucu|vuruculuk|vurus|atak)\b/.test(phrase)&&
          /\b(?:less|reduce|cut|down|softer|lower|azalt|dusur|kis)\b/.test(phrase))return reject('unknown');
      if(/\b(?:sibilan\w*|hiss\w*|s ses|s sound|tislama\w*)\b/.test(phrase)&&
          /\b(?:more|add|increase|boost|extra|arttir|artir|yukselt)\b/.test(phrase))return reject('unknown');
      const intent=classify(words);
      if(!labels.includes(intent))return reject(intent);
      if(intent==='vocal_up'&&/\b(?:less|reduce|cut|lower|decrease) (?:vocal )?clarity\b/.test(phrase))return reject('ambiguous');
      if(intent==='bass_up'&&/\b(?:reduce|cut|remove|less) (?:bass )?boost\b/.test(phrase))return reject('ambiguous');
      const axis=intent.split('_')[0];
      if(selected.has(axis)&&selected.get(axis)!==intent)return reject('conflict');
      selected.set(axis,intent);
    }
    for(const axis of protectedAxes)if(selected.has(axis))return reject('conflict');
    if(selected.get('treble')==='treble_up'&&selected.has('sibilance'))return reject('conflict');
    if(!selected.size||selected.size>4)return reject('unknown');
    return {intents:[...selected.values()],error:null};
  }
  target.X8Intent=Object.freeze({predict});
}
const model=train();
const output=[
  '// Generated by tools/train_intent.mjs from labelled bilingual examples. Do not edit.',
  "(()=>{'use strict';",String(fold),String(tokens),String(features),String(install),
  'install(window,'+JSON.stringify(model)+');','})();',''
].join('\n');
if(process.argv.includes('--check')){
  if(readFileSync(target,'utf8')!==output)throw Error('Retrain with node tools/train_intent.mjs');
}else writeFileSync(target,output);
console.log(model.groups.flat().length+' labeled prototypes, '+Object.keys(model.vocab).length+' features, '+Buffer.byteLength(output)+' bytes');
