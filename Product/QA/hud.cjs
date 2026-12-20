const {browser,boot,snap}=require('./pw.cjs');
(async()=>{
 const b=await browser();
 try{
 const p=await boot(b);
 const test={prefs:{motion:2,glass:1,compact:false,privacy:false},left:1285,subtitle:'值班中',title:'生活后勤',fraction:.389,unread:1,state:'active',quiet:false,active:true};
 const set=async obj=>p.evaluate(f=>window.DockView.update(f),{...test,...obj});
 await set({});
 await snap(p,'hud');
 await p.mouse.move(37,72);await p.waitForTimeout(320);await p.evaluate(()=>DockView.motion('wave'));await snap(p,'wave');
 await p.mouse.move(320,21);await set({left:14400,state:'paused',subtitle:'暂歇',unread:0});await snap(p,'paused');
 await set({prefs:{...test.prefs,compact:true},left:2713});await snap(p,'compact',{x:174,y:38,width:156,height:70});
 await p.emulateMedia({reducedMotion:'reduce'});await set({});await p.mouse.move(200,46);await snap(p,'reduced');
 console.log('HUD · reduced motion animations',await p.evaluate(()=>document.getAnimations().length));
 }finally{await b.close()}
})();
