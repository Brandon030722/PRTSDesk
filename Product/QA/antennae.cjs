// Check both ear tips via the bounds of the tight transparent portrait.
// The pendant is a separate control and can move without disturbing the image.
const {browser,boot,snap}=require('./pw.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
  const p=await boot(b);
  await p.evaluate(()=>document.querySelector('.portrait').decode());
  const prefs={motion:2,glass:1,compact:false,privacy:false};
  const update=async props=>p.evaluate(prefs=>DockView.update({state:'active',title:'外勤调度',left:1080,prefs,active:true,fraction:.52,quiet:false,unread:0}),{...prefs,...props});
  for(const compact of [false,true]){
   await update({compact});
   const stats=await p.evaluate(()=>{
     const portrait=document.querySelector('.portrait'),radio=document.getElementById('radio');
     const box=radio.getBoundingClientRect(),rect=portrait.getBoundingClientRect();
     const margin=Math.min(rect.left-box.left,box.right-rect.right,rect.top-box.top);
     const transforms=new Set();let fixed=true,clearance=Infinity;
     for(const type of ['still','wave','mail','done','idle','glint','drag','press','rapid','lean']){
       const start=performance.now();
       resetDynamics();
       if(['wave','mail','done','idle','glint'].includes(type))motion(type);
       if(type==='drag')DockView.moving(true,80);
       if(type==='press')radio.dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true}));
       for(let t=0;t<1440;t+=16){
         if(type==='rapid'&&t<450&&t%32===0)motion('wave');
         if(type==='lean')radio.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:12,clientY:12}));
         cancelAnimationFrame(raf);step(start+t);
         const r=portrait.getBoundingClientRect();
         fixed&&=r.left===rect.left&&r.top===rect.top&&r.width===rect.width&&r.height===rect.height;
         const gem=document.getElementById('gem');
         transforms.add(gem.getAttribute('transform'));
         const top=new DOMPoint(82,145).matrixTransform(gem.getScreenCTM());
         clearance=Math.min(clearance,top.y-(r.top+r.height*.85));
       }
       if(type==='drag')DockView.moving(false);
       radio.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));
     }
     return {margin,clearance,fixed,poses:transforms.size,width:rect.width};
   });
   console.log({compact,...stats});
   assert(stats.margin>1&&stats.clearance>0&&stats.fixed&&stats.poses>10&&stats.width>55);
  }
  await update({privacy:true});
  assert(await p.locator('.portrait').isHidden());assert(await p.locator('.relay').isVisible());
  await snap(p,'radio-private');
  await update({});
  await p.evaluate(()=>FoldAPI.drag(.5,false));
  assert(await p.locator('.portrait').isHidden());assert(await p.locator('.relay').isVisible());
  await p.evaluate(()=>FoldAPI.reset(false));
  assert(await p.locator('.portrait').isVisible());
  console.log('PASS still portrait, visible ears, independent pendant, privacy and folding');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
