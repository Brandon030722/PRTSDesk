const {mount,browser,snap}=require('./fixture.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
 for(const [width,height] of [[1032,686],[789,559]]){
 const p=await mount(b,{viewport:{width,height}});p.setDefaultTimeout(3300);
 const act=(name,v)=>p.locator('[data-do="'+name+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 const keys=v=>p.keyboard.press(v);
 await act('nav','note');await act('shelf');assert.equal(await p.locator('.shelfRow').count(),5);await snap(p,'shelf-'+width);await keys('Escape');
 await p.evaluate(()=>{
   const e=dockRuntime;
   e.data({type:'addWork',value:'LOCAL_NOTE_STAYS_HERE'},now);
   e.data({type:'pref',key:'minutes',value:60},now);
   for(let i=0;i<14;i++){
     e.data({type:'pref',key:'task',value:i%8},now);e.data({type:'start'},now);
     now+=3600000;e.tick(3600,now);now+=800000;
   }
   e.data({type:'accept'},now);e.effects.length=0;showPage('note')
 });
 await act('binder');await act('bindOne',8);await act('bindOne',11);await act('bindOne',14);
 await snap(p,'binder-select-'+width);await act('bindOne',10);
 assert.equal(await p.locator('.toBind.chosen').count(),3);
 const outside=await p.evaluate(()=>[...document.querySelectorAll('.toBind,.bound,.sheetBody')].map(o=>[o.clientWidth,o.scrollWidth,o.clientHeight,o.scrollHeight]));
 assert(outside.every(([w,W,h,H])=>W-w<=1&&H-h<=1),JSON.stringify(outside));
 const ok=await p.evaluate(()=>[document.querySelector('[data-do="bindDone"]').getBoundingClientRect().bottom<innerHeight-6,...Array.from(document.querySelectorAll('.printed>span')).map(t=>t.getBoundingClientRect().height<20)]);
 assert(ok.every(Boolean),JSON.stringify(ok));
 await act('bindDone');assert.equal(await p.locator('.printed').count(),3);
 assert.equal(await p.evaluate(()=>getData().booklets[14].length),3);
 assert.ok(!(await p.textContent('#bound')).includes('LOCAL_NOTE_STAYS_HERE'));await snap(p,'bound-'+width);
 await act('exportBook');assert.deepEqual(await p.evaluate(()=>[fakeCommand.type,fakeCommand.id]),['exportBook',14]);
 let box=await p.locator('#bound').boundingBox();
 await p.mouse.move(box.x+100,box.y+120);await p.mouse.down();await p.mouse.move(box.x+219,box.y+120,{steps:8});await p.mouse.up();await p.waitForTimeout(420);
 assert.equal(await p.locator('.toBind').count(),7);await act('bindOne',2);await act('bindDone');await p.waitForTimeout(435);
 await p.locator('#bound').focus();await keys('ArrowRight');assert.equal(await p.locator('.printed').count(),3);await keys('Escape');
 await p.evaluate(()=>{loadDesk(snapshotDesk());showPage('note')});await act('binder');assert.equal(await p.locator('.printed').count(),3);
 await keys('Escape');await act('nav','users');await p.fill('#crewQuery','凯尔希');assert.equal(await p.locator('.fragment').count(),1);await p.locator('.fragment summary').click();
 await p.fill('#crewQuery','德克萨斯');await act('buddy');await act('nav','home');await act('start');await p.evaluate(()=>tick(1080));
 assert.equal(await p.evaluate(()=>crew[getData().letters[0].who].name),'德克萨斯');
 console.log('PASS journal, max 3, export request, paper drag, keyboard, restored, appendix, partner',width,JSON.stringify(outside.at(-1)));
 await p.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
