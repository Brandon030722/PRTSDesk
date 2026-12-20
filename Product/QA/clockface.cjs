const {mount,browser,snap}=require('./fixture.cjs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
 for(const [width,height] of [[1032,686],[789,559]]){
 const p=await mount(b,{viewport:{width,height}},23);
 p.setDefaultTimeout(3000);
 const act=(k,v)=>p.locator('[data-do="'+k+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 const input=p.locator('#deadline');
 await p.fill('#workDraft','图像标注核对');
 await act('timeInput');await act('timeTab',1);await p.waitForTimeout(300);
 assert.equal(await input.inputValue(),'23:37');
 await input.fill('2:99');await input.press('Enter');
 assert.equal(await p.evaluate(()=>!!getData().active),false);
 await input.fill('23:16');
 assert.ok(await p.locator('[data-do=untilStart]').isDisabled());
 const dial=await p.locator('#dial').boundingBox(),x=dial.x+dial.width/2,y=dial.y+dial.height*.5;
 await p.mouse.move(x-45,y);await p.mouse.down();await p.mouse.move(x,y-67,{steps:6});await p.mouse.up();
 assert.equal(await input.inputValue(),'01:12');
 await p.locator('#dial').focus();await p.keyboard.press('End');assert.equal(await input.inputValue(),'03:12');
 await p.keyboard.press('Home');assert.equal(await input.inputValue(),'23:17');
 await p.keyboard.press('ArrowRight');assert.equal(await input.inputValue(),'23:18');
 await p.locator('[data-do=quarter]').first().click();assert.equal(await input.inputValue(),'23:30');
 await input.fill('00:10');assert.ok((await p.textContent('#untilHelp')).includes('次日'));
 await snap(p,'clock-'+width);
 await input.press('Enter');
 const info=await p.evaluate(()=>getData());
 assert.equal(info.active.goal,3480);assert.equal(info.active.label,'图像标注核对');assert.equal(info.prefs.minutes,25);
 await p.evaluate(()=>tick(3479));
 assert.equal(await p.textContent('#remaining'),'00:01');
 await p.evaluate(()=>tick(1));
 assert.equal(await p.evaluate(()=>getData().history[0].elapsed),3480);
 const dates=await p.evaluate(()=>getData().stats);
 assert.deepEqual(Object.values(dates).sort((a,b)=>a-b),[600,2880]);
 console.log('PASS clock face, drag, keyboard, midnight, journal split',width);
 await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
