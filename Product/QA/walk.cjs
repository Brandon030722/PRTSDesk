const {browser,mount,snap}=require('./fixture.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
 const p=await mount(b,{viewport:{width:1010,height:680}});
 p.setDefaultTimeout(2800);
 let err=[];p.on('pageerror',e=>err.push(String(e)));
 const act=async(name,v,scope=p)=>scope.locator('[data-do="'+name+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 const inspect=async name=>{await snap(p,name);assert.equal(await p.evaluate(()=>{
   const s=document.querySelector('.splitPane'),v=document.querySelector('.veil');
   if(s&&getComputedStyle(s).display!=='grid')return false;
   if(s&&s.firstElementChild.getBoundingClientRect().right>s.lastElementChild.getBoundingClientRect().left)return false;
   if(v&&getComputedStyle(v).position!=='absolute')return false;
   if(document.querySelector('.personRow')&&document.querySelectorAll('.personRow').length>100&&document.getElementById('peopleList').scrollHeight<3000)return false;
   return ![...document.querySelectorAll('.sheetBody,.letterBody,.console,.readingPane,.column,.fields,.profile')].some(e=>e.scrollWidth>e.clientWidth+3)
 }),true,name);console.log(name,await p.evaluate(()=>[...document.querySelectorAll('.console,.listBox,.sheetBody,.letterBody,.profile,.readingPane,.greeting,.column,.logPaper,.fields')].map(x=>[x.classList[0],x.scrollWidth-x.clientWidth,x.scrollHeight-x.clientHeight])))};
 const step=async n=>p.evaluate(n=>tick(n),n);
 await act('jobs');await inspect('jobs');await act('pickTask','3');await act('route','1');
 await act('jobs');await act('pickTask','0');await act('route','0');
 await act('preset','1');await p.waitForTimeout(300);await p.fill('#workDraft','把实验方法写完');
 await act('start');await inspect('live');await act('talk');await act('care','1');await inspect('talk');await act('dismiss');
 await step(1080);await inspect('arrived');
 await act('read');await inspect('letter');await act('respond','ask');await act('respond','further');await inspect('conversation');
 await act('nav','users');await inspect('people');await p.fill('#crewQuery','逻各斯');await act('invite');await inspect('search');
 await step(1920);await act('nav','home');await inspect('report');await act('souvenir');await p.click('#pull');await inspect('ticket');await act('dismiss');
 await act('nav','note');await inspect('notes');await act('note');await p.fill('#noteText','明天再做图');await p.check('#carryNote');await act('saveNote');await act('work');await inspect('work');await act('dismiss');
 await act('nav','prefs');await inspect('prefs');await act('settingsTab','link');await inspect('api');
 assert.deepEqual(err,[]);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
