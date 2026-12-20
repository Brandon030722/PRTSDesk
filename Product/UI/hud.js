'use strict';
const $=key=>document.getElementById(key), host=$('hud');
const post=body=>window.webkit?.messageHandlers?.desk?.postMessage(body) ?? undefined;
const pad=n=>String(n).padStart(2,'0');
const format=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const els=['gem','dial'];
const parts=Object.fromEntries(els.map(id=>[id,$(id)]));
let f=null,mode=2,enabled=true,raf=0,previous=0,over=false,drag=false,pressed=false,captionHandle=0;
let c=0,showTime=false,lastRest=-Infinity,visible=true,attentionTimer,quietTimer;
let until=0,sweep=0,lastCaption='',eventPhase='',motionNow=0,excite=0;
const settings={x:[25,10],y:[27,11],press:[30,12],sway:[23,6],charm:[23,6]};
const points=Object.fromEntries(Object.keys(settings).map(k=>[k,{x:0,v:0,t:0}]));
const angle=(v,x,y)=>'rotate('+v.toFixed(2)+' '+x+' '+y+')';
const move=(x,y)=>'translate('+x.toFixed(2)+' '+y.toFixed(2)+')';
const set=(key,v)=>parts[key].setAttribute('transform',v);
const cl=(x,m=1)=>Math.max(-m,Math.min(m,x));
const resetDynamics=()=>{for(const d of Object.values(points)){d.t=d.x=d.v=0}els.forEach(k=>parts[k].removeAttribute('transform'));host.classList.remove('arrive');$('glow').setAttribute('opacity','.32');eventPhase='';previous=0;until=0;cancelAnimationFrame(raf);raf=0};
function wake(){if(enabled&&visible&&!raf)raf=requestAnimationFrame(step)}
function step(now){
  raf=0;
  if(!enabled||!visible)return;
  const dt=previous?Math.min(.035,(now-previous)*.001):.016;
  previous=now;
  let still=true;
  for(const [name,p] of Object.entries(points)){
    const [w,damp]=settings[name];
    // Limit the response to repeated taps on the pendant.
    p.v=cl(p.v,name==='sway'?22:18);
    // Semi-implicit damped springs with bounded substeps are stable on both 60 and 120 Hz.
    const sub=Math.ceil(dt/.005)||1,h=dt/sub;
    for(let i=0;i<sub;i++){p.v+=(w*w*(p.t-p.x)-2*damp*p.v)*h;p.x+=p.v*h}
    if(Math.abs(p.x-p.t)+Math.abs(p.v)*.06>.002)still=false;
    else {p.x=p.t;p.v=0}
  }
  const phase=Math.max(0,1-(until-now)/Math.max(1,motionNow));
  const inMotion=phase<1;
  const beat=phase>=1?0:Math.sin(Math.PI*phase)**2;
  const wave=Math.sin(phase*5*Math.PI)*beat;
  // Only the independent pendant and the anonymous radio dial respond to events.
  const p=points;
  const nudge=cl(p.press.x)*1.8;
  set('gem',move(0,nudge-1.2*beat)+angle(p.charm.x*17+p.x.x*4+wave*6,82,145));
  $('glow').setAttribute('opacity',String(Math.min(1,.32+.66*beat+Math.abs(p.charm.x)*.4)));
  set('dial',angle(20*p.sway.x+8*p.x.x+7*p.y.x+wave*12,82,103));
  if(!inMotion&&eventPhase){host.classList.remove('arrive');$('glow').setAttribute('opacity','.32');eventPhase=''}
  if(!still||inMotion)wake();else previous=0;
}
// One letter flies above the timer, rotating with its tangent. The same paper
// travels back to the radio when a reply leaves the desk.
function flyLetter(back=false){
  if(!visible||!enabled||mode<2||over||drag||Fold.active||!f||f.prefs.privacy||f.prefs.compact)return;
  const layer=$('postmark');
  for(const anim of layer.getAnimations({subtree:true}))anim.cancel();
  const path=t=>{
    const u=1-t;
    return [82*u*u*u+342*u*u*t+788*u*t*t+295*t*t*t,
      63*u*u*u-9*u*u*t+18*u*t*t+62*t*t*t];
  };
  const poses=Array.from({length:43},(_,i)=>{
    const pct=i/42,travel=.5-.5*Math.cos(pct*Math.PI),t=back?1-travel:travel;
    const [x,y]=path(t),next=path(t+.005),a=Math.atan2(next[1]-y,next[0]-x)*18;
    const size=.38+.62*Math.pow(Math.sin(pct*Math.PI),.7);
    return {offset:pct,opacity:Math.min(1,pct*8,(1-pct)*8),transform:'translate('+(x-12.5)+'px,'+(y-9.5)+'px) rotate('+a+'deg) scale('+size+')'};
  });
  const duration=back?650:820;
  layer.querySelector('svg').animate(poses,{duration,easing:'linear'});
  layer.querySelectorAll('i').forEach((star,i)=>{
    const t=.32+i*.158,[x,y]=path(back?1-t:t);
    const point=(v,s)=>'translate('+x+'px,'+(y+v)+'px) scale('+s+') rotate('+(v*5)+'deg)';
    star.animate([{opacity:0,transform:point(0,.3)},{opacity:.94,transform:point(3,1.25),offset:.28},{opacity:0,transform:point(16,.25)}],{duration:345,delay:duration*t});
  });
  if(!back)$('mail').querySelector('svg').animate([{transform:'scale(1)'},{transform:'scale(1.15,.86)'},{transform:'scale(.97,1.08)'},{transform:'scale(1)'}],{duration:315,delay:duration-98});
}
function sent(){motion('wave');flyLetter(true)}
function motion(type) {
  if(!enabled||!visible)return;
  if(!['wave','mail','done'].includes(type)&&until>performance.now())return;
  if(type==='mail')flyLetter();
  motionNow=({glint:850,idle:1480,wave:970,mail:1040,done:1240})[type];
  until=performance.now()+motionNow;eventPhase=type;
  if(['wave','mail','done'].includes(type)){
    host.classList.toggle('arrive',type==='mail');
    points.charm.v=Math.min(-16,points.charm.v);points.sway.v=Math.max(20,points.sway.v);
    host.querySelector('.echo').animate([{opacity:.8,transform:'scale(.66)'},{opacity:0,transform:'scale(1.78)'}],{duration:580,easing:'cubic-bezier(.2,.8,.3,1)'});
    shine();
  }
  wake();
}
function shine() {
  if(!enabled||!visible||performance.now()-sweep<800)return;
  sweep=performance.now();
  host.querySelector('.glare').animate([{transform:'translateX(-150px) skewX(-26deg)'},{transform:'translateX(400px) skewX(-26deg)'}],{duration:840,easing:'cubic-bezier(.2,.8,.4,1)'});
}
function schedule(){
  clearTimeout(attentionTimer);if(!enabled||mode<2||!visible||!f||f.quiet||f.prefs.compact||f.state.toLowerCase().includes('paused'))return;
  const delay=6500+Math.random()*6200+(f.active?4200:0);
  attentionTimer=setTimeout(()=>{if(!over&&!drag)motion(++c%4===0?'idle':'glint');schedule()},delay);
}
let echoUntil=0,secondKnock=0,firstPhrase=null,contactState='';
function whisper(){
  const time=performance.now();
  if(!f?.knock||!visible||drag||Fold.active||f.prefs.compact||f.prefs.privacy)return;
  const second=!!(firstPhrase&&contactState===f.state&&time<secondKnock);
  if(!second){firstPhrase=f.knock;contactState=f.state}
  secondKnock=second?0:time+5000;
  caption(firstPhrase[+second],true);
  echoUntil=time+(second?3850:5000);
  captionHandle=setTimeout(()=>caption(''),echoUntil-time);
  if(!enabled)return;
  points.sway.v=second?-11:8;points.charm.v=second?16:-14;
  wake();
  if(second)motion('wave');
  $('knock').querySelectorAll('i').forEach((el,i)=>{
    el.getAnimations().forEach(a=>a.cancel());
    el.animate([{transform:'scale(.45)',opacity:.1},{transform:'scale(1.05)',opacity:1,offset:.18},{transform:'scale(2.65)',opacity:0}],
      {duration:555,delay:145*i,easing:'cubic-bezier(.16,.63,.44,1)'});
  });
  $('caption').animate([{opacity:.32,transform:'translateY(.75px) scale(.93)'},{opacity:1,transform:'translateY(-.7px) scale(1.016)',offset:.62},{opacity:1,transform:'none'}],{duration:320});
}
function caption(text,special=false){
  clearTimeout(captionHandle);lastCaption=text;echoUntil=0;
  $('caption').classList.toggle('whisper',special);
  $('caption').textContent=text;$('caption').classList.toggle('show',!!text);
}
function hint(target){
  if(drag||!f)return '';
  if(target==='time')return f.active?(f.state.toLowerCase().includes('paused')?'继续计时':'暂停计时'):f.state==='report'?'看交班简报':'设定值班时间';
  if(target==='mail')return f.prefs.privacy?'通讯':f.unread?f.unread+' 封未读，慢慢看':'桌边回信';
  if(target==='fold')return f.prefs.compact?'展开终端':'收成小挂件';
  if(target==='chief')return f.prefs.privacy?'打开值班室':'点这里找阿米娅';
  if(target==='pendant')return f.prefs.privacy?'横拉挂坠，收起或展开':'轻敲两下找我 · 横拉收放';
  if(target==='identity')return '点击展开 · 按住拖动';
  if(target==='radio'){
    if(f.prefs.privacy)return '打开值班室';
    const messages=f.state==='active'?['我来守门。','不用停笔，博士。','有人来，我会记下。','您的茶还热着。']:f.state==='paused'?['您回来啦。','时间替您停好了。']:f.state==='report'?['辛苦了，博士。','一起下班吧。']:['我在，博士。','这边给您留了座。','今天也一起值班吗？'];
    return messages[excite%messages.length];
  }
  return '';
}
let currentTarget='';
host.addEventListener('pointerenter',()=>{over=true;excite++;if(enabled){points.charm.v+=6;wake();shine()}});
host.addEventListener('pointermove',e=>{
  if(drag)return;
  const b=host.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,button=e.target.closest('button')?.id||'';
  const isGem=button==='knock'||button==='radio'&&Math.abs(x-(f?.prefs.compact?30:50))<(f?.prefs.compact?13:17)&&b.height-y<23;
  $('radio').classList.toggle('tug',isGem);
  const name=isGem?'pendant':e.target.closest('#chief')?'chief':button;
  if(name!==currentTarget&&performance.now()>=echoUntil){currentTarget=name;clearTimeout(captionHandle);captionHandle=setTimeout(()=>caption(hint(name)),name==='radio'?210:315)}
  if(!enabled)return;
  host.style.setProperty('--pointer',(100*x/b.width).toFixed(1)+'%');
  points.x.t=cl((x-b.width*.158)/(b.width*.46));points.y.t=cl((y-b.height*.62)/(b.height*.45));
  wake();
});
function lift(){pressed=false;points.press.t=0;points.charm.v-=9;wake()}
host.addEventListener('pointerleave',()=>{over=false;currentTarget='';$('radio').classList.remove('tug');if(performance.now()>=echoUntil)caption('');points.x.t=points.y.t=0;if(pressed)lift();host.style.removeProperty('--pointer');wake()});
host.addEventListener('pointerdown',e=>{if(e.button!==0)return;caption('');if(e.target.closest('.radio')){pressed=true;points.press.t=1;wake()}});
window.addEventListener('pointerup',()=>{if(pressed)lift()});
window.addEventListener('pointercancel',lift);
host.addEventListener('click',e=>{
  if(!f||drag||Fold.active||performance.now()-lastRest<128)return;
  const name=e.target.closest('button')?.id||'identity';
  caption('');
  if(name==='knock'){whisper();return}
  secondKnock=0;
  if(name==='fold'||f.prefs.compact&&name==='radio'){
    post({type:'pref',key:'compact',value:!f.prefs.compact});return;
  }
  if(e.target.closest('#chief')&&!f.prefs.privacy){post({type:'quick',value:'assistant'});return}
  if(name==='radio'){motion('wave');if(e.shiftKey){post({type:'quick',value:'assistant'});return}}
  if(name==='mail'){post({type:'quick'});return}
  if(name==='time'&&f.active){post({type:'toggle'});return}
  post({type:'open',value:name==='mail'?'mail':'home'});
});
document.addEventListener('contextmenu',event=>{event.preventDefault();post({type:'menu'})});
function changeMode(){
  mode=f?.prefs.motion??2;enabled=mode>0&&!reduced.matches&&!f?.reduce;
  host.classList.toggle('still',!enabled);
  if(!enabled){resetDynamics();for(const a of document.getAnimations())a.cancel()}
  schedule();
}
reduced.addEventListener('change',changeMode);
function update(frame) {
  const old=f;f=frame;const p=f.prefs;
  if(!old||p.motion!==old.prefs.motion||old.reduce!==f.reduce||old.state!==f.state||old.quiet!==f.quiet||old.prefs.compact!==p.compact)changeMode();
  if(!Fold.active&&(!old||p.compact!==old.prefs.compact))Fold.reset(p.compact);
  const paused=f.state.toLowerCase().includes('paused');
  const setText=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  for(const [k,v] of Object.entries({private:p.privacy,compact:p.compact&&!Fold.active,sleepy:paused,wide:f.left>=6000,unread:!!f.unread&&!p.privacy,glass0:p.glass===0,glass2:p.glass===2}))host.classList.toggle(k,v);
  setText('digits',format(f.left));setText('chief',p.privacy?'专注':'阿米娅');
  setText('subject',p.privacy?'工作计时':f.title);
  setText('state',paused?'点此继续':f.quiet&&!p.privacy&&f.state==='active'?'静默':f.state==='active'?'点此暂停':f.state==='idle'?'安排值班':f.subtitle);
  $('mail').dataset.count=String(Math.min(f.unread||0,99));
  $('time').setAttribute('aria-label',format(f.left)+' '+hint('time'));
  $('mail').setAttribute('aria-label',hint('mail'));
  $('fold').setAttribute('aria-label',p.compact?'展开终端':'收成小挂件');
  $('radio').setAttribute('aria-label',p.compact?'展开终端':p.privacy?'打开值班室':'阿米娅 · 打开值班室');
  if(!old||f.state!==old.state||f.fraction<old.fraction){
    $('fill').style.transition='none';requestAnimationFrame(()=>requestAnimationFrame(()=>$('fill').style.removeProperty('transition')));
  }
  $('fill').style.width=(f.fraction*100).toFixed(4)+'%';
  if(old?.state!==f.state&&old){caption('');if(f.state==='report')motion('done');else if(!paused)motion('wave')}
  if(p.privacy!==old?.prefs.privacy||p.compact!==old?.prefs.compact||p.tone!==old?.prefs.tone||old?.state!==f.state){
    secondKnock=0;firstPhrase=null;caption('');
  }
  if(!old&&f.first&&!p.privacy&&!p.compact&&!over&&f.state==='idle'){
    caption('点终端排班 · 点名字找我');
    captionHandle=setTimeout(()=>caption(''),4700);
    if(mode===2)motion('wave');
  }
  if(f.events?.some(e=>e.kind==='peek')&&!p.privacy&&!f.quiet&&!p.compact){
    if(!over)caption('');motion('mail')
  }
}
function dockVisibility(v){visible=v;secondKnock=0;firstPhrase=null;caption('');resetDynamics();if(!v)for(const a of document.getAnimations())a.cancel();schedule()}
function moving(on,dx=0){
  drag=on;secondKnock=0;caption('');
  if(!on){lastRest=performance.now();lift();points.x.t=0;points.y.t=0;points.sway.t=0;return}
  points.sway.t=cl(dx*.05);points.x.t=cl(-dx*.03);points.charm.v+=cl(dx*.1)*4;wake();
}
window.DockView={update,moving,motion,sent,dockVisibility};
post({type:'readyHUD'});
