const {browser,mount,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();try {
  for(const width of [1032,789]){
   const p=await mount(b,{viewport:{width,height:width===789?559:686}});
   p.setDefaultTimeout(3600);
   const act=k=>p.locator('[data-do="'+k+'"]').first().click();
   const check=async()=>{
     await p.waitForTimeout(350);
     const info=await p.evaluate(()=>{
       const r=$('tourRing').getBoundingClientRect(), c=$('tourCard').getBoundingClientRect();
       return [c.left>=0&&c.top>=0&&c.bottom<=innerHeight&&c.right<=innerWidth,
        (r.right<=c.left||c.right<=r.left||r.bottom<=c.top||c.bottom<=r.top),$('tourCard').innerText.slice(0,50),r.toJSON(),c.toJSON()];
     });
     assert(info[0]&&info[1],JSON.stringify(info));
   };
   const play=async(key)=>{
     await act('tour');let n=0;
     while(await p.locator('#tour').count()){
       await check();
       if(n===0)await snap(p,'tour-'+key+'-'+width);
       if(key==='settings'&&n===2)await snap(p,'tour-key-'+width);
       await p.keyboard.press('ArrowRight');assert(++n<=10);
     }
     assert(n>0);
   };
   await p.evaluate(()=>{nativeStub.host='https://example.invalid/v1';nativeStub.model='offline-test';});
   await play('home');
   await p.evaluate(()=>{showPage('prefs');tab='link';render()});
   await p.fill('#providerHost','https://draft.invalid/v1');
   await play('settings');
   assert.equal(await p.inputValue('#providerHost'),'https://draft.invalid/v1');
   await p.evaluate(()=>{testBridge({type:'start'});tick(540);showPage('mail')});
   await play('mail');
   assert(await p.isVisible('#writeInput'));assert.equal(await p.locator('.sheet').count(),0);await p.fill('#writeInput','你那份还热吗？');await snap(p,'write-'+width);
   await p.evaluate(()=>{window.sends=[];const old=testBridge;window.testBridge=cmd=>{if(cmd.type==='apiSend')sends.push(cmd);old(cmd)}});
   await act('sendAPI');
   assert(await p.evaluate(()=>sends.length===1&&sends[0].value==='你那份还热吗？'&&!('system' in sends[0])&&!modal&&!document.querySelector('pre.writing')));
   assert(await p.isVisible('.typingReply'));
   await snap(p,'chat-typing-'+width);
   await p.evaluate(()=>DutyView.apiResponse({kind:'end',requestID:sends[0].requestID,message:'暂时未送达'}));
   assert.equal(await p.inputValue('#writeInput'),'你那份还热吗？');
   assert(await p.evaluate(()=>document.activeElement.id==='writeInput'&&!modal));
   await p.keyboard.press('Enter');
   assert.equal(await p.evaluate(()=>sends.length),2);
   await p.evaluate(()=>{
     const cmd=sends[1];testBridge({type:'online',id:cmd.id,value:{q:cmd.value,a:'热着呢。您摸一下盒子底下，小心烫。'}});
     DutyView.apiResponse({kind:'end',requestID:cmd.requestID,ok:true});
   });
   await p.fill('#writeInput','先写下句');
   await p.waitForTimeout(1200);
   assert.equal(await p.inputValue('#writeInput'),'先写下句');
   await p.fill('#writeInput','');
   assert.equal(await p.locator('.typingReply').count(),0);
   assert.equal(await p.locator('.bubble.net').count(),1);
   assert(!(await p.innerText('body')).match(/外部生成|系统消息|确认本次发送|查看请求|接口续写/));
   await snap(p,'conversation-'+width);
   await p.click('[data-do=respond][data-v=ask]');
   assert(await p.isVisible('.typingReply'));
   await p.waitForTimeout(940);
   assert.deepEqual(await p.locator('.conversation .bubble').evaluateAll(els=>els.map(e=>e.className)),['bubble in','bubble out','bubble net','bubble out','bubble in']);
   await snap(p,'chat-thread-'+width);
   for(const page of ['life','users','note']){await p.evaluate(page=>showPage(page),page);await play(page)}
   await act('tour');await p.keyboard.press('Escape');assert.equal(await p.locator('#tour').count(),0);
   await p.close(); console.log('PASS direct send, failed draft, fresh reply and spotlight on six pages',width);
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
