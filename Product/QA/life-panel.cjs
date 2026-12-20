const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
 for(const width of [1032,789]){
  const p=await mount(b,{viewport:{width,height:width===789?559:686}});
  p.setDefaultTimeout(4000);
  const act=(op,key)=>p.locator('[data-do="'+op+'"]'+(key===undefined?'':'[data-v="'+key+'"]')).first().click();
  await p.evaluate(()=>{testBridge({type:'start'});tick(47)});
  await act('nav','life');
  await snap(p,'life-'+width);
  assert(await p.evaluate(()=>document.querySelector('.mast').getBoundingClientRect().right<document.querySelector('nav').getBoundingClientRect().left));
  await act('shipGreet');await act('promise','1');
  assert(await p.evaluate(()=>state.active.datePlan==='q01'&&state.active.office[0].greeted));
  await p.evaluate(()=>{tick(432)});
  await snap(p,'life-chain-'+width);
  assert((await p.innerText('#lifeList')).includes('蛋黄'));
  await act('shipView','people');
  assert.equal(await p.locator('.lifeRow').count(),200);
  await p.fill('#lifeQuery','古米');assert.equal(await p.locator('.lifeRow').count(),1);
  await p.evaluate(()=>tick(60));assert.equal(await p.inputValue('#lifeQuery'),'古米');
  await p.fill('#lifeQuery','');await act('shipOn');await snap(p,'life-people-'+width);
  await p.evaluate(()=>{testBridge({type:'extend'});tick(1600);testBridge({type:'start'});tick(47)});
  await act('shipView','memory');await snap(p,'life-memory-'+width);
  assert((await p.innerText('.lifeInset')).includes('加了时间'));
  await act('lifeForget');await act('lifeCancel');assert(await p.evaluate(()=>state.life.enabled));
  await p.evaluate(()=>{nativeStub={host:'https://example.test',model:'test',limit:5};showPage('prefs');tab='link';render()});
  await p.selectOption('#autoMode','2');await act('lifeAPI',1);
  assert.notEqual(await p.evaluate(()=>fakeCommand.type),'apiLife');
  await p.check('#autoConsent');await act('lifeAPI',1);
  assert.equal(await p.evaluate(()=>fakeCommand.type),'apiLife');await snap(p,'life-settings-'+width);
  await p.close();
 }
 console.log('PASS life UI, promise, branching conversations, roster, memory and opt-in');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
