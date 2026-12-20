const {browser,boot}=require('./pw.cjs'), assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
  const p=await boot(b);
  p.setDefaultTimeout(3000);
  const f={first:true,prefs:{motion:2,glass:1,compact:false,privacy:false},left:1500,subtitle:'待接班',title:'生活后勤',fraction:0,unread:0,state:'idle',quiet:false,active:false};
  const update=obj=>p.evaluate(f=>DockView.update(f),{...f,...obj});
  const flights=()=>p.evaluate(()=>document.querySelector('#postmark').getAnimations({subtree:true}).length);
  await update({});await p.waitForTimeout(410);
  await p.screenshot({path:'Review/hud-hint.png',omitBackground:true});
  assert.equal(await p.locator('#caption.show').count(),1);
  const arrived={state:'active',first:false,active:true,unread:1,events:[{kind:'peek'}],left:960,subtitle:'值班中',fraction:.36};
  await update(arrived);assert.equal(await flights(),4);
  for(const [type,method] of [['arrive','mail'],['sent','send']]){
    const sample=await p.evaluate(method=>{
      method==='mail'?DockView.motion(method):DockView.sent();
      for(const anim of document.querySelector('#postmark').getAnimations({subtree:true})){
        anim.pause();anim.currentTime=method==='mail'?385:340;
      }
      const svg=document.querySelector('#postmark svg'),r=svg.getBoundingClientRect();
      const k=svg.getAnimations()[0].effect.getKeyframes();
      return {x:r.x,y:r.y,yEnd:r.bottom,start:k[0].transform,end:k.at(-1).transform}
    },method);
    assert(sample.x>100&&sample.x<240&&sample.y>=0&&sample.yEnd<32);
    assert(method==='mail'?sample.start.includes('69.5px'):sample.end.includes('69.5px'));
    await p.screenshot({path:'Review/hud-'+type+'.png',omitBackground:true});
    console.log('PASS',type,Math.round(sample.y),Math.round(sample.yEnd));
  }
  await p.evaluate(()=>DockView.dockVisibility(false));assert.equal(await flights(),0);
  await p.evaluate(()=>DockView.dockVisibility(true));
  for(const z of [{compact:true},{privacy:true},{motion:0},{motion:1}]){
    await update({...arrived,prefs:{...f.prefs,...z}});assert.equal(await flights(),0);
  }
  await p.emulateMedia({reducedMotion:'reduce'});await update(arrived);assert.equal(await flights(),0);
  console.log('PASS compact, privacy, restrained and reduced motion, hidden');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
