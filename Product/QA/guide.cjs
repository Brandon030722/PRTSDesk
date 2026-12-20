const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{for(const width of [789,1032]){
   const p=await mount(b,{viewport:{width,height:width===789?559:686},reducedMotion:width===789?'reduce':'no-preference'});
   p.setDefaultTimeout(3600);
   const click=s=>p.locator(s).first().click();
   const act=(k,v,scope='')=>click(scope+'[data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]'));
   const tour=(k,n)=>click('[data-tour="'+k+'"]'+(n==null?'':'[data-at="'+n+'"]'));
   const shot=key=>snap(p,'v152/'+key+'-'+width);
   const esc=()=>p.keyboard.press('Escape');
   const walk=async(scope='.tourOpen')=>{
     await click(scope);let steps=0;
     while(await p.locator('#tour').count()){
       await p.waitForTimeout(width===789?60:370);
       const bounds=await p.evaluate(()=>{
         const r=$('tourRing').getBoundingClientRect(),c=$('tourCard').getBoundingClientRect();
         return [r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&c.bottom<=innerHeight&&c.top>=0&&
           (r.right<=c.left||c.right<=r.left||r.bottom<=c.top||c.bottom<=r.top),document.querySelector('#tourCard h3').textContent,r.toJSON(),c.toJSON()];
       });
       assert(bounds[0],JSON.stringify(bounds));await p.keyboard.press('ArrowRight');assert(++steps<=10);
     }
     assert(steps);
   };
   await p.evaluate(()=>{
     const bridge=testBridge;window.called=[];window.testBridge=c=>{called.push(c.type);bridge(c)};
     nativeStub={host:'https://example.test',model:'test'};showPage('home');
   });
   const baseline=await p.evaluate(()=>[snapshotDesk(),called.slice()]);
   await click('.tourOpen');await tour('menu');await shot('directory');await tour('jump',1);
   const title=await p.innerText('#tourCard h3');await tour('practice');
   await tour('pick',0);await shot('practice');await tour('pick',1);await tour('pick',0);await tour('rethink');await tour('pick',2);await tour('confirm');
   assert.equal(await p.innerText('#tourCard h3'),'练习完成');
   await tour('practice');await tour('pick',1);await tour('pick',2);await tour('pick',1);await tour('resume');
   assert.equal(await p.innerText('#tourCard h3'),title);await tour('locate');
   assert.deepEqual(await p.evaluate(()=>[snapshotDesk(),called.slice()]),baseline);
   console.log('PASS',width,'practice, directory, no bridge or persistence');
   await p.evaluate(()=>{testBridge({type:'start'});tick(47)});await click('.tourOpen');await shot('pause');
   await p.evaluate(()=>testBridge({type:'toggle'}));await p.waitForTimeout(390);
   assert.match(await p.innerText('#tourCard h3'),/继续/);
   await p.evaluate(()=>{testBridge({type:'toggle'});tick(1500)});await p.waitForTimeout(390);
   assert.match(await p.innerText('#tourCard h3'),/简报/);await esc();
   await act('nav','note');await act('note');await p.fill('#noteText','下一班记得校图');await p.check('#carryNote');await p.mouse.click(48,110);
   await act('note');assert.equal(await p.inputValue('#noteText'),'下一班记得校图');assert(await p.isChecked('#carryNote'));await esc();
   await act('nav','life');await act('shipView','people');await p.fill('#lifeQuery','不存在的舱室');await act('clearRoster');assert.equal(await p.locator('.lifeRow').count(),200);await walk();
   await act('nav','users');await p.fill('#crewQuery','不存在的联系人');await act('nav','note');await act('nav','users');assert.equal(await p.locator('#profile [data-do=direct]').count(),0);
   await p.focus('#crewQuery');await esc();assert.equal(await p.inputValue('#crewQuery'),'');
   await p.fill('#crewQuery','德克萨斯');await p.keyboard.press('Enter');
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.do),'direct');await act('direct',3);await act('bond',3);await walk('.sheetGuide');
   assert(await p.evaluate(()=>page.inert&&$('header').inert&&!layer.inert));await esc();await act('notebook',3);await esc();
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.v),'3');
   await p.fill('#writeInput','第一句');
   for(const line of ['第二句','第三句']){
     await p.keyboard.press('Enter');await p.fill('#writeInput',line);
     await p.evaluate(()=>DutyView.apiResponse({requestID:pending.requestID,ok:false,message:'模拟失败',kind:'end'}));
   }
   assert.equal(await p.locator('.failedLine').count(),2);await act('recoverDraft',0);assert.equal(await p.inputValue('#writeInput'),'第一句');
   assert.match(await p.innerText('#paperBody'),/第三句/);assert.match(await p.innerText('#paperBody'),/第二句/);
   console.log('PASS',width,'timer transition, journal, roster, focus, failed drafts');
   await act('nav','prefs');await walk();await act('settingsTab','story');await walk();await act('settingsTab','about');await walk();
   await p.close();
   const a=await mount(b,{viewport:{width,height:width===789?559:686},reducedMotion:width===789?'reduce':'no-preference'});
   await book(a,width);await a.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
async function book(p,width){
 p.setDefaultTimeout(3200);
 const act=(k,v,scope='')=>p.locator(scope+'[data-do="'+k+'"]'+(v==null?'':'[data-v="'+v+'"]')).first().click();
 const esc=()=>p.keyboard.press('Escape');
 await p.evaluate(()=>{
  nativeStub={host:'https://example.test',model:'test',hasKey:false};
  testBridge({type:'start'});testBridge({type:'visit'});testBridge({type:'online',id:1,value:{q:'约好了，去甲板看星星。',a:'好呀。',memory:[{id:0,kind:'约定',summary:'晚上去甲板看星星。',next:'上甲板吗？'}]}});
  testBridge({type:'direct',id:3});const id=getData().letters.find(m=>m.who===3).id;
  testBridge({type:'online',id,value:{q:'喜欢看看花',a:'好呀。',memory:[{id:0,kind:'近况',summary:'今天看了花',next:''}]}});
  showPage('life');
 });
 await act('shipView','memory');await p.selectOption('#page #memoryOwner','3');await p.fill('#page #noteFind','花');
 await act('notebook',-1);await act('tour',null,'#layer ');await snap(p,'v152/book-guide-'+width);
 for(let i=0;await p.locator('#tour').count();i++){
   assert(i<10);await p.waitForTimeout(350);const bounds=await p.evaluate(()=>{
     const r=$('tourRing').getBoundingClientRect(),c=$('tourCard').getBoundingClientRect();
     return [r.right<=c.left||c.right<=r.left||r.bottom<=c.top||c.bottom<=r.top,$('tourCard').querySelector('h3').innerText,r.toJSON(),c.toJSON()];
   });assert(bounds[0],JSON.stringify(bounds));await p.keyboard.press('ArrowRight');
 }
 await p.selectOption('#layer #memoryOwner','0');await esc();
 assert.equal(await p.inputValue('#page #memoryOwner'),'3');assert.equal(await p.inputValue('#page #noteFind'),'花');
 await act('sortHistory');assert.notEqual(await p.evaluate(()=>fakeCommand.type),'apiArchive');await snap(p,'v152/confirm-scope-'+width);
 await act('cancelArchive');await act('sortHistory');await act('approveArchive');
 assert.deepEqual(await p.evaluate(()=>[fakeCommand.type,fakeCommand.id]),['apiArchive',3]);
 await p.locator('[data-do=lifeForget]').dblclick({delay:50});await p.waitForTimeout(600);assert(await p.evaluate(()=>state.life.enabled&&modal==='eraseBook'));await act('lifeCancel');
 await act('nav','prefs');await act('settingsTab','link');await p.fill('#providerModel','draft-model');await p.fill('#providerKey','fixture');await p.selectOption('#capacity','32768');
 await act('settingsTab','link');await act('settingsTab','general');await act('settingsTab','link');
 assert.deepEqual(await p.evaluate(()=>[$('providerModel').value,$('capacity').value,$('providerKey').value.length]),['draft-model','32768',7]);
 await act('notebook',-1);await act('forgetOne');await act('forgetOne');assert.equal(await p.locator('#layer .savedChat').count(),1);await esc();
 await p.fill('#providerHost','https://second.example.test');assert.equal(await p.inputValue('#providerKey'),'');
 await p.fill('#providerKey','fixture');await act('settingsTab','general');
 await p.evaluate(()=>{DutyView.visible(false);DutyView.visible(true)});await act('settingsTab','link');assert.equal(await p.inputValue('#providerKey'),'');
 await p.evaluate(()=>{testBridge({type:'pref',key:'privacy',value:true});showPage('life')});await act('shipView','memory');
 assert.equal(await p.locator('#lifeList .passage,#lifeList [data-do=lifeForget]').count(),0);
 console.log('PASS',width,'correct recipient after closing book, confirmation, double click, privacy, API draft and removal');
}
