const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{const b=await browser();try{
 for(const [width,height] of [[1032,686],[789,559]]){
 const p=await mount(b,{viewport:{width,height}});p.setDefaultTimeout(3400);
 const act=(name,v)=>p.locator('[data-do="'+name+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 await p.evaluate(()=>{
  testBridge({type:'pref',key:'task',value:4});testBridge({type:'buddy',id:Desk.byName('可露希尔')});
  testBridge({type:'invite',id:Desk.byName('银灰')});
  testBridge({type:'start'});tick(97);
 });
 await snap(p,'buddy-'+width);await p.locator('.partner[data-do=profile]').click();assert.equal(await p.textContent('#profile h2'),'可露希尔');
 await act('nav','home');await act('log');await snap(p,'field-'+width);await act('callField');
 await p.locator('#paperBody').waitFor();await snap(p,'field-letter-'+width);
 const detail=await p.evaluate(()=>[getData().letters[0].custom.side,getData().active.checkIn,getData().letters[0].id,getData().seen,getData().queue,Desk.byName('银灰')]);
 assert.equal(detail[0],5);assert.equal(detail[1],detail[2]);assert.deepEqual(detail[3],{});assert.equal(detail[4],detail[5]);
 await act('respond','joined');
 await p.evaluate(()=>{const original=window.testBridge;
   window.testBridge=cmd=>{if(cmd.type==='hideDesk'){window.tucked=true;DutyView.visible(false)}else original(cmd)};
 });
 await act('backToWork');assert(await p.evaluate(()=>window.tucked));await p.evaluate(()=>showPage('home'));await act('log');
 await p.locator('.fieldCall [data-do="read"]').click();assert(await p.locator('#paperBody').isVisible());
 await p.evaluate(()=>tick(470));
 const db=await p.evaluate(()=>getData());
 assert.equal(db.letters.length,2);
 assert.equal(db.letters[0].who,detail[4]);assert(!db.letters[0].notified);assert.equal(db.queue,-1);
 await act('nav','home');await p.evaluate(()=>tick(360));await act('log');
 assert((await p.textContent('.routeSheet')).includes('当班搭档 · 可露希尔'));
 await snap(p,'field-done-'+width);
 console.log('PASS',width,'buddy, live field, reply, reread, preserved next invite, next silent, route detail');
 await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e.stack.slice(0,530));process.exitCode=1});
