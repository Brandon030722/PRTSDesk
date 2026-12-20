const {browser,mount,snap}=require('./fixture.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await browser();let checks=0;
 const ok=(x,title)=>{assert(x,title);checks++};
 try{
 for (const [w,h] of [[1032,686],[869,600],[789,559],[1280,810]]){
 const p=await mount(b,{viewport:{width:w,height:h}});
 const problems=[];p.on('pageerror',e=>problems.push(String(e)));p.setDefaultTimeout(3500);
 const act=async(name,v,base=p)=>base.locator('[data-do="'+name+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 const pause=n=>p.waitForTimeout(n);
 const step=n=>p.evaluate(n=>tick(n),n);
 const s=()=>p.evaluate(()=>getData());
 const nav=v=>act('nav',v);
 const dismiss=()=>p.keyboard.press('Escape');
 const view=async n=>{
   const sizes=await p.evaluate(()=>[...document.querySelectorAll('.sheetBody,.column,.letterBody,.console,.readingPane,.fields,.logPaper,.profile,.greeting,.slot,.amount')].map(e=>[e.className,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]));
   ok(sizes.every(([c,x,X])=>X-x<4),n+' overflow at '+w+JSON.stringify(sizes));
   if(w===789&&['mail','home','live','prefs','users','jobs'].includes(n))await snap(p,'narrow-'+n);
 };
 await view('home');
 await pause(460);
 for(let i=0;i<2;i++){
   const info=await p.evaluate(()=>[...document.querySelectorAll('.object')].map(e=>{
     const r=e.getBoundingClientRect();return [e.dataset.do,!!r.width,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.object')?.dataset.do===e.dataset.do]}));
   console.log(w,i,info.map(a=>a.join('/')).join(' '));
   ok(info.filter(el=>el[2]).length>=3,'scene hit points');
   for (const [name,v] of info){
     if(!v||name==='scene')continue;
     await act(name,undefined,p.locator('.objects'));
     if(name==='deskNote'){await nav('home');await pause(250)}
     else{ok(await p.locator('.sheet').isVisible(),'sheet '+name);await dismiss()}
   }
   await act('scene',undefined,p.locator('.objects'));await pause(280);
 }
 await act('jobs');await view('jobs');
 for(let i=0;i<8;i++){await act('pickTask',i);ok(await p.locator('.jobChoice.chosen').getAttribute('data-v')===String(i),'job index '+i)}
 await act('pickTask',0);await act('route',0);
 await act('timeInput');await p.fill('#minuteInput','241');await p.keyboard.press('Enter');ok(await p.locator('.sheet').isVisible(),'invalid minutes blocked');await p.fill('#minuteInput','17');await p.keyboard.press('Enter');await pause(450);ok((await s()).prefs.minutes===17,'custom 17');
 const r=p.locator('#ruler');await r.focus();await p.keyboard.press('End');await pause(470);ok((await s()).prefs.minutes===240,'end');await p.keyboard.press('Home');await pause(490);ok((await s()).prefs.minutes===5,'home');
 const box=await r.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await p.mouse.move(x+34,y);await p.mouse.down();await p.mouse.move(x-80,y,{steps:4});await p.mouse.up();
 await p.mouse.down();await p.mouse.move(x+20,y,{steps:6});await p.mouse.up();await pause(620);
 const m=(await s()).prefs.minutes;ok(m>=5&&m<=240&&Number(await p.textContent('#amount'))===m,'reverse and stop');
 await p.mouse.wheel(0,90);await pause(260);ok((await s()).prefs.minutes>=m,'wheel');
 await act('preset',0);await pause(470);
 await p.fill('#workDraft','只在本机 <b>工作</b>');await act('start');await view('live');
 ok((await s()).active.label==='只在本机 <b>工作</b>'&&!(await p.locator('.queueField .ell b').count()),'plain text job');
 await act('work');await p.fill('#workEntry','在写第二件事中…');await p.evaluate(()=>document.querySelector('#workEntry').setSelectionRange(4,6));await step(540);
 const focus=await p.evaluate(()=>[document.activeElement.id,document.activeElement.selectionStart,document.activeElement.selectionEnd,document.activeElement.value]);
 assert.deepEqual(focus,['workEntry',4,6,'在写第二件事中…']);checks++;
 await p.keyboard.press('Enter');ok((await s()).work.length===2,'add work');
 await dismiss();await nav('mail');await view('mail');await act('respond','ask');await act('respond','further');ok((await s()).letters[0].branch==='further','reply');
 await act('favoriteLetter');await act('subList',1);ok((await s()).keep.length===1,'star letter');
 await nav('users');await view('users');
 await p.fill('#crewQuery','德克萨斯');ok(await p.locator('.personRow').count()>=1,'name');await act('invite');await act('star');
 await p.fill('#crewQuery','轰鸣的无意义组合');ok(await p.locator('.personRow').count()===0,'empty');await p.fill('#crewQuery','');await p.selectOption('#tag','six');ok(await p.locator('.personRow').count()===107,'six star count');
 await nav('prefs');await view('prefs');await act('opt-motion',0);ok(await p.evaluate(()=>document.body.classList.contains('still')),'still');
 await nav('home');await act('extend');await step(60);await act('toggle');const elapsed=(await s()).active.elapsed;await step(180);ok((await s()).active.elapsed===elapsed,'pause');await act('toggle');await step(1200);ok((await s()).history.length===1,'report');
 await act('souvenir');let ticket=p.locator('#pull'),bb=await ticket.boundingBox();await p.mouse.move(bb.x+bb.width-10,bb.y+35);await p.mouse.down();await p.mouse.move(bb.x+bb.width+86,bb.y+35,{steps:8});await p.mouse.up();
 ok(await ticket.getAttribute('aria-expanded')==='true','ticket drag');
 await act('pin');await dismiss();await nav('note');await act('note');await p.fill('#noteText','下一班先看图表');await p.check('#carryNote');await act('saveNote');await nav('home');await act('accept');await act('start');ok(!!(await s()).active.bookmark,'sticky carry');
 await act('sticky');await dismiss();await act('endAsk');await act('endNow');await act('rest');await step(302);ok(!(await s()).active&&!(await s()).rest,'rest no restart');
 ok(problems.length===0,problems.join(','));
 await p.close();
 }
 console.log('PASS',checks);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
