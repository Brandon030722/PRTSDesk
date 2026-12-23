'use strict';
const $=key=>document.getElementById(key), host=$('hud');
const post=body=>window.webkit?.messageHandlers?.desk?.postMessage(body) ?? undefined;
const pad=n=>String(n).padStart(2,'0');
const format=n=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let f=null,mode=2,enabled=true,raf=0,drag=false,lastRest=-Infinity,visible=true,sweep=0;

function shine(){
  if(!enabled||!visible||performance.now()-sweep<800)return;
  sweep=performance.now();
  host.querySelector('.glare')?.animate(
    [{transform:'translateX(-150px) skewX(-26deg)'},{transform:'translateX(360px) skewX(-26deg)'}],
    {duration:820,easing:'cubic-bezier(.2,.8,.4,1)'}
  );
}
function motion(type){
  if(!enabled||!visible)return;
  if(type==='mail'){
    host.classList.add('arrive');
    setTimeout(()=>host.classList.remove('arrive'),900);
    $('mail')?.querySelector('svg')?.animate(
      [{transform:'scale(1)'},{transform:'scale(1.16,.86)'},{transform:'scale(.96,1.08)'},{transform:'scale(1)'}],
      {duration:340}
    );
  }
  if(['wave','mail','done'].includes(type))shine();
}
function sent(){motion('wave')}

function statusLine(frame){
  const p=frame.prefs, paused=frame.state.toLowerCase().includes('paused');
  if(p.privacy)return paused?'已暂停':frame.active?'专注中':frame.state==='report'?'已完成':'工作计时';
  if(frame.state==='report')return '交班简报';
  if(frame.state==='rest')return '离桌休息';
  if(frame.state==='restPaused')return '休息暂停';
  if(paused)return '暂歇';
  if(frame.state==='active')return frame.quiet?'静默值班':frame.title;
  return frame.title;
}

host.addEventListener('pointerenter',()=>{if(enabled)shine()});
host.addEventListener('pointermove',e=>{
  if(drag||!enabled)return;
  const b=host.getBoundingClientRect();
  host.style.setProperty('--pointer',(100*(e.clientX-b.left)/b.width).toFixed(1)+'%');
});
host.addEventListener('pointerleave',()=>{host.style.removeProperty('--pointer')});
host.addEventListener('click',e=>{
  if(!f||drag||Fold.active||performance.now()-lastRest<128)return;
  const name=e.target.closest('button')?.id||'identity';
  if(name==='fold'){post({type:'pref',key:'compact',value:!f.prefs.compact});return}
  if(name==='mail'){post({type:'quick'});return}
  if(name==='time'&&f.active){post({type:'toggle'});return}
  if(f.prefs.compact&&name==='time'){post({type:'pref',key:'compact',value:false});return}
  post({type:'open',value:'home'});
});
document.addEventListener('contextmenu',event=>{event.preventDefault();post({type:'menu'})});

function changeMode(){
  mode=f?.prefs.motion??2;
  enabled=mode>0&&!reduced.matches&&!f?.reduce;
  host.classList.toggle('still',!enabled);
  if(!enabled)for(const a of document.getAnimations())a.cancel();
}
reduced.addEventListener('change',changeMode);

function update(frame){
  const old=f;f=frame;const p=f.prefs;
  if(!old||p.motion!==old.prefs.motion||old.reduce!==f.reduce||old.state!==f.state||old.prefs.compact!==p.compact)changeMode();
  if(!Fold.active&&(!old||p.compact!==old.prefs.compact))Fold.reset(p.compact);
  const paused=f.state.toLowerCase().includes('paused');
  const setText=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  for(const [k,v] of Object.entries({
    private:p.privacy,
    compact:p.compact&&!Fold.active,
    idle:f.state==='idle',
    report:f.state==='report',
    sleepy:paused,
    wide:f.left>=6000,
    unread:!!f.unread&&!p.privacy,
    glass0:p.glass===0,
    glass2:p.glass===2
  }))host.classList.toggle(k,v);
  setText('digits',format(f.left));
  setText('subject',statusLine(f));
  $('mail').dataset.count=String(Math.min(f.unread||0,99));
  $('time').setAttribute('aria-label',format(f.left)+(f.active?(paused?' 继续计时':' 暂停计时'):' 打开值班台'));
  $('mail').setAttribute('aria-label',p.privacy?'通讯':f.unread?f.unread+' 封未读':'桌边回信');
  $('fold').setAttribute('aria-label',p.compact?'展开终端':'收成小挂件');
  if(!old||f.state!==old.state||f.fraction<old.fraction){
    $('fill').style.transition='none';
    requestAnimationFrame(()=>requestAnimationFrame(()=>$('fill').style.removeProperty('transition')));
  }
  $('fill').style.width=(f.fraction*100).toFixed(4)+'%';
  if(old?.state!==f.state&&old){if(f.state==='report')motion('done');else if(!paused)motion('wave')}
  if(f.events?.some(e=>e.kind==='peek')&&!p.privacy&&!f.quiet&&!p.compact)motion('mail');
}

function dockVisibility(v){
  visible=v;
  if(!v)for(const a of document.getAnimations())a.cancel();
}
function moving(on){
  drag=on;
  if(!on)lastRest=performance.now();
}
window.DockView={update,moving,motion,sent,dockVisibility};
post({type:'readyHUD'});
