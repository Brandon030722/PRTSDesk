const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
 for(const width of [789,1032]){
  const p=await mount(b,{viewport:{width,height:width===789?559:686}});
  const act=(op,v)=>p.locator('[data-do="'+op+'"]'+(v==null?'':'[data-v="'+v+'"]')).first().click({timeout:2500});
  await p.evaluate(()=>{
    nativeStub={host:'https://example.test',model:'test'};
    testBridge({type:'start'});testBridge({type:'visit'});
    testBridge({type:'online',id:1,value:{q:'约好了，下回咱们上甲板看星星。我带星图，你带两杯无糖茶。',a:'好呀，博士。我也想看看那张星图。',memory:[{id:0,kind:'约定',summary:'博士约我去甲板看星星。星图归博士，两杯无糖茶归我。',next:'博士，星图带了吗？我去泡两杯茶，咱们上甲板吧。'}]}});
    tick(1500);testBridge({type:'start'});testBridge({type:'invite',id:2});testBridge({type:'visit'});
    testBridge({type:'online',id:2,value:{q:'以后坐车我喜欢靠窗。',a:'行，靠窗。',memory:[{id:0,kind:'偏好',summary:'博士坐车喜欢靠窗。',next:'靠窗那排，照旧？'}]}});
    showPage('life');
  });
  assert((await p.innerText('.lifeInset')).includes('星图带了吗'));
  await act('shipView','memory');
  assert.equal(await p.locator('.savedChat').count(),2);
  await snap(p,'private-notes-'+width);
  assert(!await p.evaluate(()=>Array.from(document.querySelectorAll('.lifeBody,.savedChat,.lifeInset')).some(n=>n.scrollWidth>n.clientWidth+2)));
  await p.selectOption('#memoryOwner','2');
  assert.equal(await p.locator('.savedChat').count(),1);
  assert((await p.innerText('.savedChat')).includes('靠窗'));
  await act('forgetOne');await act('keepOne');await act('forgetOne');await act('forgetOne');
  assert(!(await p.innerText('#lifeList')).includes('靠窗'));
  await p.locator('.lifeInset [data-do=read]').click({timeout:2000});
  assert((await p.innerText('#paperBody')).includes('星图带了吗'));
  await snap(p,'personal-recall-'+width);
  await p.evaluate(()=>testBridge({type:'online',id:1,value:{q:'带了，走吧。',a:'好。',memory:[]}}));
  const text=await p.innerText('#paperBody');
  assert(text.indexOf('星图带了吗')<text.indexOf('带了，走吧'));
  assert.equal(await p.locator('#writeInput').count(),1);
  await act('nav','life');await act('shipView','memory');await act('lifeForget');await act('eraseAllNotes');
  assert.equal(await p.locator('.savedChat').count(),0);
  assert(await p.evaluate(()=>state.letters.find(m=>m.id===1).online.length===2));
  console.log('PASS',width,'memory list, sender filter, forget one, proactive reply order, erase and keep history');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
