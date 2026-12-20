const {browser,snap,path}=require('./pw.cjs'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const b=await browser();try{
 const p=await b.newPage({viewport:{width:1280,height:800}});
 p.setDefaultTimeout(4000);const errors=[],network=[];
 p.on('pageerror',e=>{console.log('ERROR',e.message.slice(0,140));errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,150));console.log('console',m.text().slice(0,150))}});
 p.on('request',r=>{if(/^https?:/i.test(r.url()))network.push(r.resourceType())});
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(path.resolve('../博士值班室 · 桌角体验.html')).href);
 await p.waitForFunction(()=>readyDesk&&readyRadio);
 const h=p.frameLocator('#radioView'),d=p.frameLocator('#deskView');
 const top=v=>p.locator('[data-action="'+v+'"]').click();
 const act=(k,v)=>d.locator('[data-do="'+k+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
 const wait=n=>p.waitForTimeout(n);
 const r=()=>p.locator('#radioArea').boundingBox();
 async function drag(dx,dy,gem=false){
    const box=await r();
    const x=box.x+(gem?(box.width>220?50:31):125),y=box.y+(gem?box.height-12:box.height-38);
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:15});await p.mouse.up();await wait(520);
 }
 await snap(p,'trial-idle');
 const secret=h.locator('#knock');
 await secret.click();await wait(200);
 const one=await h.locator('#caption.whisper').textContent();
 await secret.click();await wait(360);
 const two=await h.locator('#caption.whisper').textContent();
 assert(one&&two&&one!==two);
 assert(await p.locator('#drawer').isHidden()&&await p.locator('#quick').isHidden());
 await snap(p,'trial-knock');
 const old=await r();await drag(-240,-84);assert(Math.abs((await r()).x-old.x+240)<2,'free drag');
 const before=await r();
 await drag(113,0,true);assert.equal((await r()).width,156,'fold gesture');
 await snap(p,'trial-mini');
 await drag(-128,2,true);assert.equal((await r()).width,330,'unfold gesture');
 assert(Math.abs((await r()).x-before.x)<2,'anchored');
 assert.equal(await h.locator('#caption.whisper.show').count(),0,'drag cannot also tap');
 await h.locator('#chief').click();assert(await p.locator('#quick').isVisible());await top('hide');
 await h.locator('#radio').click();
 assert(await h.locator('img.portrait').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
 await d.locator('#workDraft').fill('今晚把实验表补完');await act('start');
 assert(await p.locator('#drawer').isHidden());await wait(200);
 await h.locator('#time').click();await wait(170);assert.equal(await p.evaluate(()=>f.state),'paused');
 await h.locator('#time').click();await wait(180);assert.equal(await p.evaluate(()=>f.state),'active');
 await top('letter');await snap(p,'trial-letter');assert(await p.locator('#slip').isVisible());
 await h.locator('#mail').click();await snap(p,'trial-quick');await top('qask');await top('qfurther');await top('whole');
 assert((await d.locator('#paperBody').textContent()).includes('土豆'));
 assert(await d.locator('#writeInput').isDisabled());assert.equal(await d.locator('#providerKey').count(),0);
 await act('nav','prefs');await act('settingsTab','link');
 assert.equal(await d.locator('#providerKey').count(),0);
 await act('close');await top('done');await snap(p,'trial-report');
 assert.equal(await p.evaluate(()=>state().total),1500);
 await act('close');
 await p.setViewportSize({width:475,height:800});await snap(p,'trial-small');
 await Promise.all([p.waitForEvent('load'),top('reset')]);await p.waitForFunction(()=>typeof readyDesk!=='undefined'&&readyDesk&&readyRadio&&f.state==='idle');
 assert.deepEqual(await p.evaluate(()=>[state().total,state().letters.length,state().history.length,state().work.length]),[0,0,0,0]);assert.equal(network.length,0);assert.deepEqual(errors,[]);
 console.log('PASS standalone: offline, drag, fold, unfold, assistant, work, pause, continue, mail, quick, further, full text, API disabled, finish, reset; outgoing requests',network.length);
 }finally{await b.close()}
})().catch(e=>{console.error(String(e).slice(0,350));console.error(e.stack.split('\n').slice(-2));process.exitCode=1})
