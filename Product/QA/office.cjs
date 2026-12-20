const {browser,path,fs}=require('./pw.cjs'),{pathToFileURL}=require('node:url');
const vm=require('node:vm'),assert=require('node:assert/strict');
const c=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nglobalThis.D=Desk;',c);
const {D}=c;
const stories=new Set(),visitors=new Set();
for(let i=1;i<=18;i++){
 const e=new D.Engine();e.s.next=i;e.data({type:'start'});e.tick(47);
 const v=e.brief().office;assert.equal(v.visit,'chief');assert(D.byName(v.name)>=0);
 stories.add(v.body);visitors.add(v.name);
 assert.equal(v.person>=0,true);
 const later=new D.Engine(e.dump());
 later.data({type:'toggle'});later.tick(26);assert.notEqual(later.brief().office.note,v.note);
 const hi={type:'greet',id:v.at,shift:i};
 later.data({...hi,shift:i+1});assert(!later.brief().office.greeted);
 later.data(hi);later.data(hi);later.tick(22);later.data(hi);
 assert.equal(later.s.active.timeline.filter(t=>t.kind==='counter').length,2);
 e.tick(51);assert.equal(e.s.active.timeline.filter(t=>t.text===v.body).length,1);
}
assert.equal(stories.size,18);assert.equal(visitors.size,9);
const doctor=new D.Engine();
doctor.data({type:'start'});doctor.tick(540.5);
const letter=doctor.s.letters[0];
assert.equal(doctor.brief().office.visit,'doctor');
assert.equal(doctor.brief().office.mail,letter.id);
doctor.data({type:'pref',key:'peeks',value:0});
assert.equal(doctor.brief().office.visit,undefined);
doctor.data({type:'pref',key:'peeks',value:2});
assert.equal(doctor.brief().office.note,'给你留了一封信');
doctor.data({type:'quiet',value:'all'});
assert.equal(doctor.brief().office.visit,undefined);
console.log('PASS doctor letter link, private previews and quiet');
const legacy=new D.Engine();legacy.data({type:'start'});legacy.tick(230);
delete legacy.s.prefs.loft;delete legacy.s.active.office;
const current=new D.Engine(legacy.dump());current.data({type:'toggle'});current.tick(4);
assert(current.brief().office);assert.equal(current.s.active.office.length,0);
current.tick(248);assert.equal(current.s.active.office.length,1);
for(const key of ['compact','privacy','loft']){
 current.data({type:'pref',key,value:key!=='loft'});assert.equal(current.brief().office,null);
 current.data({type:'pref',key,value:key==='loft'});
}
console.log('PASS old save, no backfill, preferences, 18 visits, 9 visitors, replay and late greeting');
(async()=>{
 const b=await browser();
 try{
 const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:2});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(path.resolve('../博士值班室 · 桌角体验.html')).href);
 await p.waitForFunction(()=>readyDesk&&readyRadio&&loftReady);
 const scene=p.frameLocator('#loftView');
 const snap=async(name)=>{
   await p.waitForTimeout(380);const r=await p.locator('#loftView').boundingBox();
   await p.screenshot({path:'Review/office-'+name+'.png',clip:{x:r.x-10,y:r.y-12,width:350,height:292}});
 };
 await p.locator('[data-action=guest]').click();await snap('guest');await p.waitForTimeout(1400);await snap('arrival');
 assert.equal(await scene.locator('#name').innerText(),'古米 → 阿米娅');
 await scene.locator('#dispatch').click();await snap('story');
 await scene.locator('#greet').click();await snap('hello');
 assert.equal(await scene.locator('#greet').innerText(),'继续工作');
 await scene.locator('#greet').click();
 await p.evaluate(()=>run(null,52));
 await scene.locator('#dispatch').click();assert(await p.locator('#drawer').isVisible());
 await p.evaluate(()=>closeTab());
 await scene.locator('#assist').click();assert(await p.locator('#quick').isVisible());
 await p.evaluate(()=>hideShort());
 const r=await p.locator('#loftView').boundingBox();
 assert.equal(await scene.locator('#runner,#porter,#cart,#deck,svg').count(),0);
 const card=await scene.locator('#glass').boundingBox();
 assert(card.y>r.y+r.height/2 && card.y+card.height<=r.y+r.height);
 await p.evaluate(()=>run({type:'toggle'}));await p.waitForTimeout(150);
 assert.deepEqual(await p.locator('#loftView').boundingBox(),r);
 assert.equal(await scene.locator('#name').innerText(),'暂歇');
 assert.deepEqual(errors,[]);
 console.log('PASS offline office, log, guest, greet, assistant, position, no courier and pause');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
