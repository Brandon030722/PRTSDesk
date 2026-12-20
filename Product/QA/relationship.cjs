const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();try{
 const p=await mount(b,{viewport:{width:1230,height:1420}});p.setDefaultTimeout(3200);
 const result=await p.evaluate(async()=>{
   document.getElementById('shell').style.display='none';
   const mosaic=document.createElement('div');
   mosaic.style='display:grid;grid-template-columns:repeat(15,1fr);background:#081e2e;height:100vh;text-align:center;font-size:12px;padding:10px 0';
   mosaic.innerHTML=crew.map((c,i)=>'<div>'+contactFace(i)+'<div>'+esc(c.name)+'</div></div>').join('');
   document.body.append(mosaic);
   const nodes=Array.from(mosaic.querySelectorAll('.faceTile'));
   nodes.forEach(el=>el.style='width:65px;height:65px;'+el.getAttribute('style'));
   const images=new Set(nodes.map(el=>getComputedStyle(el).backgroundImage));
   await Promise.all([...images].map(async url=>{const image=new Image();image.src=url.slice(5,-2);await image.decode()}));
   return [images.size,new Set(nodes.map(el=>getComputedStyle(el).backgroundImage+getComputedStyle(el).backgroundPosition)).size,portraitOrder.every((n,i)=>n===crew[i].name)];
 });
 assert.deepEqual(result,[7,205,true]);
 await snap(p,'v152/portraits');await p.close();
 console.log('PASS all 205 identity slots and local asset decode');
 for(const width of [789,1032]){
 const p=await mount(b,{viewport:{width,height:width===789?559:686},reducedMotion:width===789?'reduce':'no-preference'});
 p.setDefaultTimeout(3400);
 const act=(k,v)=>p.locator('[data-do="'+k+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 await p.evaluate(()=>{nativeStub={host:'https://example.test',model:'test'};showPage('users')});
 await act('choosePerson',3);await act('direct',3);
 assert.equal(await p.locator('#writeInput').count(),1);
 assert(await p.evaluate(()=>query().who===3&&Desk.valid(state)&&!state.active));
 await p.evaluate(()=>{
  dockRuntime.s.affection.by[3]={points:88};
  testBridge({type:'online',id:selection,value:{q:'今天也一起回去吧。',a:'行，我去取车。',memory:[]}});
 });
 assert(await p.locator('.confession').count()===1);
 await snap(p,'v152/offer-'+width);
 await p.locator('.confession button').click();await snap(p,'v152/respond-'+width);
 await act('bondStep','accept');await p.locator('#layer [data-do=bond]').click();assert.equal(await p.evaluate(()=>state.affection.partner),-1);
 await act('bondStep','accept');await act('bondConfirm');assert.equal(await p.evaluate(()=>state.affection.partner),3);
 await p.evaluate(()=>{dockRuntime.s.affection.by[0]={points:100};showPage('users')});
 await act('choosePerson',0);await act('bond',0);assert.equal(await p.locator('[data-do=bondStep]').count(),0);
 await act('dismiss');await act('choosePerson',3);await act('bond',3);
 await act('bondStep','separate');await act('bondConfirm');
 assert.equal(await p.evaluate(()=>state.affection.partner),-1);
 await act('choosePerson',0);await act('bond',0);await act('bondStep','confess');await act('bondConfirm');
 assert.equal(await p.evaluate(()=>state.affection.partner),0);
 await snap(p,'v152/partner-'+width);await act('nav','prefs');await act('settingsTab','link');
 await snap(p,'v152/config-'+width);
 await p.selectOption('#capacity','32768');await act('applyAPI');
 assert.equal(await p.evaluate(()=>fakeCommand.capacity),32768);
 await p.close();console.log('PASS',width,'direct, offer, cancel, accept, exclusivity, separation, confess and capacity');
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
