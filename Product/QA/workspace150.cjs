const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();try{
 for(const width of [789,1032]){
 const p=await mount(b,{viewport:{width,height:width===789?559:686}},14);
 const click=(a,v)=>p.locator('[data-do="'+a+'"]'+(v!=null?'[data-v="'+v+'"]':'')).first().click({timeout:2800});
 const shot=async key=>{await snap(p,'v152/'+(process.env.BEFORE?'before-':'')+key+'-'+width);
 console.log(key,width,await p.evaluate(()=>Array.from(document.querySelectorAll('#page,.column,.chatHeader,.console,.greeting,.lifeBody,.chatDock,.splitPane,.paperHeader,#header')).filter(n=>n.clientWidth+3<n.scrollWidth||n.clientHeight+3<n.scrollHeight&&!n.classList.contains('lifeBody')).map(n=>[n.className,n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight])))};
 await shot('home');await click('start');await p.evaluate(()=>{tick(50);testBridge({type:'visit'});testBridge({type:'online',id:1,value:{q:'下次值班一起看星星吧，我带星图。',a:'好呀，我去借一盏红光手电，您就能在甲板上看清星图了。',memory:[{kind:'约定',id:0,summary:'博士和我约好去甲板看星星，博士带星图，我带手电。',next:'博士，星图带了吗？咱们去甲板吧。',choice:'拿上星图去甲板',start:'您等我一下，我去拿手电。',end:'您看，我把手电蒙了层红纸。这样抬头看星星，眼睛也不用适应半天。',later:'博士，我把那张红纸折起来夹进星图了。下次您也可以自己试试。'}]}});tick(1450);testBridge({type:'start'});tick(50);nativeStub={host:'https://example.test',model:'test',hasKey:false};showPage('home')});
 await shot('live');
 for(const name of ['life','mail','users','note','prefs']){
 await click('nav',name);if(name==='mail')await p.evaluate(()=>openMessage(1));await shot(name);
 if(name==='mail'&&!process.env.BEFORE){
  await click('notebook');await shot('book');await click('dismiss');
  await click('planNow','go');await p.evaluate(()=>tick(100));await shot('outcome');
  assert((await p.innerText('#paperBody')).includes('蒙了层红纸'));
 }
 }
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
