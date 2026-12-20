const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{for(const width of [789,1032]){
  const opts={viewport:{width,height:width===789?559:686},reducedMotion:'reduce'};
  let p=await mount(b,opts);p.setDefaultTimeout(3500);
  const act=(key,v,scope='')=>p.locator(scope+'[data-do="'+key+'"]'+(v==null?'':'[data-v="'+v+'"]')).first().click();
  const esc=()=>p.keyboard.press('Escape');
  const shot=name=>snap(p,'v152/'+name+'-'+width);
  await act('notebook',-1);await shot('empty-book');await act('nav','users','#layer ');
  await act('choosePerson',3);await act('direct',3);await shot('first-chat');
  assert.equal(await p.locator('.firstChat').count(),1);
  await p.fill('#writeInput','说好了去看星星');await p.keyboard.press('Enter');
  assert.match(await p.innerText('#tip'),/草稿/);assert.notEqual(await p.evaluate(()=>fakeCommand.type),'apiSend');
  await act('apiSettings');await p.evaluate(()=>{nativeStub={host:'https://example.test',model:'test'};DutyView.apiResponse({profile:nativeStub,kind:'saved',connectionSaved:true})});
  await act('returnChat');assert.equal(await p.inputValue('#writeInput'),'说好了去看星星');
  await p.evaluate(()=>{
    testBridge({type:'direct',id:0});showPage('mail');
    window.addLine=(q,memory=[])=>testBridge({type:'online',id:1,value:{q,a:'好，我记着呢。',memory}});
  });
  assert.equal(await p.inputValue('#writeInput'),'说好了去看星星');
  await p.fill('#mailFind','阿米娅');assert.equal(await p.locator('#writeInput').count(),0);
  await shot('search-switch');await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>query().who),0);
  await p.fill('#mailFind','看星星');await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>query().who),3);
  await p.fill('#writeInput','');await p.fill('#mailFind','');await p.evaluate(()=>{
    addLine('我喜欢喝半糖奶茶。');addLine('我喜欢蓝色。');
    addLine('下次值班一起去甲板看星星。');addLine('下次值班等我一起去食堂。');addLine('下次值班一起去图书馆还书。');
    addLine('别忘了这件事呀。');addLine('不要忘掉刚才那件事。');
    for(let i=0;i<13;i++)addLine('再聊一句。');
  });
  assert.equal(await p.evaluate(()=>Conversation.notes(state,3).length),5);
  await act('notebook',3);await shot('notes');
  await p.fill('#layer #noteFind','忘掉');assert.equal(await p.locator('.savedChat:visible').count(),0);
  await p.fill('#layer #noteFind','半糖');assert.equal(await p.locator('.savedChat:visible').count(),1);
  await act('read',1,'#layer .savedChat:not([hidden]) ');await shot('source');
  assert(await p.evaluate(()=>{
    const el=document.querySelector('.fromMemory.out'),rect=el?.getBoundingClientRect(),body=$('paperBody').getBoundingClientRect();
    return el?.innerText.includes('半糖')&&rect.top>=body.top&&rect.bottom<=body.bottom;
  }));
  await act('clearOne');assert.match(await p.innerText('#layer'),/20 轮续聊和 5 条相关记忆.*3 条约定/);await shot('erase-warning');await esc();
  await p.evaluate(()=>addLine('别再提看星星的事了。'));
  assert(!await p.evaluate(()=>Conversation.notes(state,3).some(n=>n.summary.includes('看星星'))));
  await act('bond',3);assert.match(await p.innerText('.bondSteps'),/4 \/ 4/);await shot('score');await esc();
  console.log('PASS',width,'onboarding, reconnect, search, draft, memory intent, exact turn, deletion impact and cap');
  await p.close();p=await mount(b,opts);p.setDefaultTimeout(3500);
  await p.evaluate(()=>{nativeStub.localOnly=true;dockRuntime.s.affection.by[3]={points:89};tick(0)});
  await act('nav','users');await act('choosePerson',3);await act('invite',3);await act('nav','home');await act('start');
  await p.evaluate(()=>testBridge({type:'visit'}));await act('nav','mail');await act('respond','joined');
  assert.equal(await p.locator('.confession').count(),1);
  await act('bond',3);await act('bondLater');assert.equal(await p.locator('.confession').count(),0);
  await p.evaluate(()=>{const saved=snapshotDesk();loadDesk(saved);showPage('mail')});
  assert.match(await p.innerText('.bondChip'),/等你回应/);assert.equal(await p.locator('.confession').count(),0);
  await act('bond',3);await act('bondStep','accept');await act('bondConfirm');
  assert.match(await p.innerText('#tip'),/成为恋人/);assert(await p.evaluate(()=>state.affection.partner===3&&Desk.valid(state)));
  await p.evaluate(()=>{testBridge({type:'pref',key:'privacy',value:true});showPage('users')});
  assert.equal(await p.locator('#tag option[value=bond],.bondChip').count(),0);
  console.log('PASS',width,'offline offer, defer across restart, respond again, privacy');
  await p.close();
  p=await mount(b,opts);p.setDefaultTimeout(3000);
  await p.evaluate(()=>{
    nativeStub={host:'https://example.test',model:'test'};
    testBridge({type:'direct',id:3});
    testBridge({type:'online',id:1,value:{q:'下次值班一起去甲板看星星。',a:'好。',memory:[{id:0,kind:'约定',summary:'下回一起去甲板看星星。',next:'今晚去甲板吗？',choice:'拿上星图',start:'我拿手电。',end:'手电已蒙好红纸。',later:'红纸夹在星图里。'}]}});
    showPage('mail');
  });
  await p.fill('#writeInput','等我下班');await act('nav','home');await act('start');
  await p.evaluate(()=>{testBridge({type:'invite',id:3});testBridge({type:'visit'})});
  await act('nav','users');await act('choosePerson',3);await act('direct',3);
  assert.equal(await p.inputValue('#writeInput'),'等我下班');
  await act('notebook',3);await act('onlyPlans');await act('planNow','go','#layer ');
  await p.evaluate(()=>tick(92));assert.match(await p.innerText('#layer .savedChat'),/有了结果/);
  await shot('plan-finished');await p.close();
  console.log('PASS',width,'same-contact draft and completed plan remains in filter');
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
