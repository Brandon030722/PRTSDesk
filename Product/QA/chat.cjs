const {browser,mount}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
  const p=await mount(b,{viewport:{width:789,height:559}});
  p.setDefaultTimeout(4000);
  const box=p.locator('#writeInput'),send=p.locator('[data-do=sendAPI]');
  const count=()=>p.evaluate(()=>sends.length);
  await p.evaluate(()=>{
    testBridge({type:'start'});tick(540);showPage('mail');
    window.sends=[];const prev=testBridge;window.testBridge=c=>c.type==='apiSend'?sends.push(c):prev(c);
    window.reply=i=>{
      const c=sends[i];testBridge({type:'online',id:c.id,value:{q:c.value,a:'试验回信'+i}});
      DutyView.apiResponse({kind:'end',requestID:c.requestID,ok:true});
    }
  });
  await box.fill('草稿一');await box.press('Enter');assert.equal(await count(),0);
  await p.locator('[data-do=apiSettings]').click();
  await p.evaluate(()=>{nativeStub.host='https://test.invalid';nativeStub.model='fake';tick(0);change('mail')});
  assert.equal(await box.inputValue(),'草稿一');
  await box.press('Shift+Enter');await p.keyboard.insertText('下一行');
  assert.equal(await box.inputValue(),'草稿一\n下一行');
  await box.dispatchEvent('keydown',{key:'Enter',isComposing:true});
  assert.equal(await count(),0);
  await box.press('Enter');assert.equal(await count(),1);
  await box.fill('还在写');await box.press('Enter');
  assert.equal(await count(),1);assert(await send.isDisabled());
  await p.evaluate(()=>{
    window.before=$('writeInput');before.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    reply(0);
  });
  await p.waitForTimeout(900);
  assert(await p.evaluate(()=>before===$('writeInput')&&document.activeElement===before));
  await box.dispatchEvent('compositionend');
  await p.waitForTimeout(180);
  assert.equal(await box.inputValue(),'还在写');assert.equal(await p.textContent('.bubble.out'),'草稿一\n下一行');
  assert.equal(await p.textContent('.bubble.net'),'试验回信0');
  await box.press('Meta+Enter');await box.fill('下一句');
  await p.evaluate(()=>DutyView.apiResponse({kind:'end',ok:false,requestID:sends[1].requestID}));
  assert.equal(await box.inputValue(),'下一句');
  await p.locator('[data-do=recoverDraft]').click();assert.equal(await box.inputValue(),'还在写');
  await p.locator('[data-do=recoverDraft]').click();assert.equal(await box.inputValue(),'下一句');
  await p.evaluate(()=>{testBridge({type:'reply',id:1,value:'joined'});testBridge({type:'visit'});openMessage(2)});
  assert.equal(await box.inputValue(),'');
  await box.fill('另一封信');await box.press('Enter');await box.fill('草稿二');
  await p.evaluate(()=>openMessage(1));
  assert.equal(await box.inputValue(),'下一句');
  assert.equal(await p.locator('.typingReply').count(),0);
  await p.evaluate(()=>reply(2));assert.equal(await box.inputValue(),'下一句');
  await p.evaluate(()=>openMessage(2));
  assert.equal(await box.inputValue(),'草稿二');assert.equal(await p.textContent('.bubble.net'),'试验回信2');
  await p.emulateMedia({reducedMotion:'reduce'});
  await box.press('Enter');assert.equal(await p.locator('.typingReply i').first().evaluate(el=>getComputedStyle(el).animationName),'none');
  await p.evaluate(()=>reply(3));assert.equal(await p.locator('.typingReply').count(),0);
  assert.equal(await count(),4);
  const long='博士，\n'+'好'.repeat(395)+'完';
  await box.fill('展开说说');await box.press('Enter');
  await p.evaluate(a=>{
    const c=sends.at(-1);
    testBridge({type:'online',id:c.id,value:{q:c.value,a}});
    DutyView.apiResponse({kind:'end',requestID:c.requestID,ok:true});
  },long);
  const tail=p.locator('.bubble.net').last();
  assert.equal(await tail.textContent(),long);
  assert(await tail.evaluate(el=>Math.abs(el.getBoundingClientRect().top-$('paperBody').getBoundingClientRect().top)<24));
  assert(await p.evaluate(a=>getData().letters[0].online.at(-1).a===a,long));
  await p.evaluate(()=>{$('paperBody').scrollTop=99999});
  assert(await tail.evaluate(el=>el.getBoundingClientRect().bottom<=$('paperBody').getBoundingClientRect().bottom+1));
  console.log('PASS full 400-character reply preserved, read from start, end reachable');
  assert.equal(await p.locator('.sheet').count(),0);
  console.log('PASS offline draft, reconnect, IME during response, newline, repeat prevention, error recovery, per-letter isolation, second send, reduced motion');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
