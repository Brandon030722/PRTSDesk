const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{const b=await browser();try{
 const p=await mount(b);p.setDefaultTimeout(3200);
 const act=(name,v)=>p.locator('[data-do="'+name+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 await p.evaluate(()=>{
 const f=window.testBridge;
 f({type:'pref',key:'minutes',value:90});f({type:'start'});tick(5400);f({type:'accept'});
 f({type:'pref',key:'task',value:4});f({type:'start'});tick(4300);
 });
 await act('log');await snap(p,'ship');await act('shipChannel','3');await snap(p,'intercom');
 const count=await p.locator('.sheetBody .logBadge').count();assert(count>=3);
 await act('shipChannel','2');await snap(p,'office');await p.keyboard.press('Escape');await act('nav','users');await snap(p,'profile');
 console.log('read',count,'intercom entries');
}finally{await b.close()}})()
