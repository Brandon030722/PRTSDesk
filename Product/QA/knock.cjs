const {browser,boot,snap,fs}=require('./pw.cjs'),assert=require('node:assert/strict'),vm=require('node:vm');
const box=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nthis.engine=Desk.Engine',box);
(async()=>{
 const b=await browser();
 try{
  const time=new Date(2026,11,19,16,12).getTime();
  const d=new box.engine();d.data({type:'pref',key:'tone',value:2},time);
  const p=await boot(b);
  const key=p.locator('#knock'),bubble=p.locator('#caption');
  const apply=()=>p.evaluate(frame=>DockView.update(frame),JSON.parse(JSON.stringify(d.brief(time))));
  await apply();await key.click();await p.mouse.move(233,47);await snap(p,'first-knock');
  assert.equal(await bubble.textContent(),'在的。只敲一下就好。');
  await key.click();await p.mouse.move(325,105);await snap(p,'second-knock');
  assert.equal(await bubble.textContent(),'第二下，我会当成想我了。');
  await key.click();
  d.data({type:'pref',key:'privacy',value:true});await apply();
  assert.equal(await key.isVisible(),false);assert.equal(await bubble.textContent(),'');
  d.data({type:'pref',key:'privacy',value:false});
  const all=new Set(),forms=new Set();
  for(const mode of [0,1,2]){
   d.s.prefs.tone=mode;
   for(const h of [2,5,9,12,16,20])forms.add(d.brief(new Date(2026,11,19,h,0).getTime()).knock.join('|'));
   for(let i=0;i<8;i++){
    d.s.prefs.task=i;d.data({type:'start'},time);
    const r=()=>forms.add(d.brief(time).knock.join('|'));
    r();d.tick(103,time+103000);r();d.data({type:'care',id:i},time+103000);r();
    d.data({type:'toggle'});r();d.data({type:'toggle'});d.tick(1300,time+1403000);r();
    d.data({type:'stop'});r();d.data({type:'rest'});r();d.data({type:'stopRest'});
   }
  }
  for(const pair of forms)pair.split('|').forEach(t=>all.add(t));
  const bounds=await p.evaluate(list=>{
    const element=document.getElementById('caption');
    // Check both motion extremes, and the full width once the type is at rest.
    const anim=element.getAnimations().find(a=>a instanceof Animation && !(a instanceof CSSTransition));
    if(anim)anim.pause();
    element.style.transition='none';
    return list.flatMap(text=>{caption(text,true);return [0,199,320].map(t=>{if(anim)anim.currentTime=t;const r=element.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})})
  },[...all]);
  console.log('geometry range',bounds.reduce((r,row)=>row.map((v,k)=>k<2?Math.min(r[k],v):Math.max(r[k],v)),bounds[0]));
  assert(bounds.every(([x,y,r,b])=>x>=91&&y>=1&&r<=293&&b<=30));
  console.log('PASS',forms.size,'pairs,',all.size,'phrases, leftmost x',Math.min(...bounds.map(v=>v[0])));
  await p.emulateMedia({reducedMotion:'reduce'});await apply();await key.click();await p.waitForTimeout(250);
  assert(await bubble.textContent());assert.equal(await p.evaluate(()=>document.getAnimations().length),0);
  d.data({type:'start'});d.tick(548,time+548000);d.data({type:'pref',key:'privacy',value:true});
  assert(d.brief(time).unread>0);assert(!d.brief(time).knock);await apply();
  assert.equal(await p.locator('#hud.unread').count(),0);
  assert.equal(await p.locator('#caption.whisper').count(),0);
  console.log('PASS privacy suppresses note and unread accent, reduced motion still conveys text');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,840));process.exitCode=1});
