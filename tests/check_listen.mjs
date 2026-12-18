// Optional offline UI test. Run with Node, Playwright and a local Chromium binary.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.argv[2],args:['--disable-dev-shm-usage']});
try{
  for(const [width,height,lang] of [[320,680,'tr'],[390,844,'en'],[844,390,'tr']]){
    const page=await browser.newPage({viewport:{width,height},offline:true});
    const errors=[],requests=[];
    page.setDefaultTimeout(2500);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>requests.push(req.url()));
    await page.setContent('<meta name="viewport" content="width=device-width"><main><div id="root"></div></main>');
    for(const file of ['app.css','listen.css','listen.js']){
      const path=fileURLToPath(new URL('../android/assets/'+file,import.meta.url));
      if(file.endsWith('css'))await page.addStyleTag({path});
      else await page.addScriptTag({path});
    }
    await page.evaluate(lang=>{
      window.data={session:null,results:[],lang,choices:[{id:1,name:'Vocal'},{id:2,name:'Balanced'}]};
      window.paint=()=>window.X8Listen.render({...data,host:document.getElementById('root'),
        view(){throw Error('Unexpected live read');},
        save(session,results){
          if(window.fail)return false;
          Object.assign(data,JSON.parse(JSON.stringify({session,results})));
          return true;
        }});
      window.paint();
    },lang);
    const ui=id=>page.locator('#listen'+id);
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const state=()=>page.evaluate(()=>window.data);
    await fit();
    await ui('B').selectOption('manual');
    await ui('LabelB').fill('   Vocal ');
    await ui('Start').click();
    assert.equal((await state()).session,null);
    const custom='<img src="file://fake"> '+('X'.repeat(40));
    await ui('LabelB').fill(custom);
    await ui('Start').click();
    await fit();
    assert(!await ui('Save').count());
    await ui('HeardB').click();
    assert(!await ui('VoteA').count());
    await page.evaluate(()=>paint());
    assert.equal(await ui('HeardB').getAttribute('aria-pressed'),'true');
    await ui('HeardA').click();
    assert(await ui('Save').isDisabled());
    await ui('VoteB').click();
    await ui('Note').fill('  <img src=x> test  ');
    await ui('HeardB').click();
    assert(!await ui('Save').count());
    await ui('HeardB').click();
    assert(await ui('Save').isDisabled());
    await ui('VoteB').click();
    await page.evaluate(()=>window.fail=true);
    await ui('Save').click();
    assert.equal((await state()).results.length,0);
    assert.equal(await ui('Note').inputValue(),'  <img src=x> test  ');
    await page.evaluate(()=>window.fail=false);
    await ui('Save').click();
    const entry=(await state()).results[0];
    assert.equal(entry.choice,'b');
    assert.equal(entry.b,custom);
    assert.equal(entry.note,'<img src=x> test');
    assert(entry.at>0);
    assert.equal(await page.locator('img').count(),0);
    await fit();
    for(const action of ['Start','Skip','Cancel','Skip','ConfirmSkip'])await ui(action).click();
    assert.equal((await state()).results.length,1);
    assert.equal((await state()).session,null);
    await page.evaluate(()=>{
      data.results=Array.from({length:32},(_,i)=>({...data.results[0],note:String(i)}));
      paint();
    });
    for(const action of ['Start','HeardA','HeardB','Tie','Save'])await ui(action).click();
    const current=await state();
    assert.equal(current.results.length,32);
    assert.equal(current.results[0].choice,'tie');
    assert.equal(current.results.at(-1).note,'30');
    assert.deepEqual(requests,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS ',width+'×'+height,lang,'manual A/B, resume, both required, failed save, tie, skip, escaping, 32-entry limit, zero requests');
    await page.close();
  }
}finally{await browser.close();}
