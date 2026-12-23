'use strict';
const el=id=>document.getElementById(id),hud=el('radioView'),desk=el('deskView'),drawer=el('drawer'),dock=el('radioArea'),quick=el('quick'),slip=el('slip');
const loft=el('loftView');
let loftReady=false;
function office(){
  if(!loftReady||!pos)return;
  const H=140*scale,top=pos.y-H+6*scale;
  loft.hidden=!!(view||!f.office||mini||morph||top<0);
  if(!loft.hidden)put(loft,296,140,pos.x,top,scale);
  const suppressed=!!(pack||!slip.hidden);
  loft.contentWindow.OfficeView.update(loft.hidden?null:{...f.office,card:suppressed?false:f.office.card,motion:motionOff()?0:f.prefs.motion});
}
const btn=(key,title,idx='')=>`<button data-action="${key}" ${idx===''?'':'class="action" data-i="'+idx+'"'}>${esc(title)}${idx===''?'':'<span>↵</span>'}</button>`;
function esc(s){return String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))}
const clip=Desk.clip;
let readyDesk=false,readyRadio=false,view='',pack=null,t=Date.now(),clock=performance.now(),f=null,slipID,hintID;
let pos=null,scale=1,mini=false,morph=null,pointer=null,suppressed=0,seq=0,baseline=0;
const publicProfile={host:'',model:'',hasKey:false,used:0,localOnly:true};
const state=()=>JSON.parse(snapshotDesk());
const motionOff=()=>!f?.prefs.motion||matchMedia('(prefers-reduced-motion:reduce)').matches;
function pop(node,dy=10){
  if(!motionOff()&&!node.hidden)node.animate([{opacity:.18,translate:'0 '+dy+'px'},{opacity:1,translate:'0 0'}],{duration:265,easing:'cubic-bezier(.18,.84,.26,1)'});
}
function say(text){
  if(view){desk.contentWindow.DutyView.toast(text);return}
  clearTimeout(hintID);el('speak').textContent=text;el('speak').classList.add('up');
  hintID=setTimeout(()=>el('speak').classList.remove('up'),3100);
}
function put(node,w,h,x,y,z=1){
  Object.assign(node.style,{width:w+'px',height:h+'px',left:Math.round(x)+'px',top:Math.round(y)+'px',transform:'scale('+z+')'});
}
function anchor(child){
  if(child.hidden)return;
  const r=dock.getBoundingClientRect(),h=child.offsetHeight;
  const scene=loft.hidden?r:loft.getBoundingClientRect();
  const top=Math.min(r.top,scene.top),bottom=Math.max(r.bottom,scene.bottom);
  child.style.left=Math.max(6,Math.min(innerWidth-child.offsetWidth-6,r.right-child.offsetWidth-3))+'px';
  child.style.top=clip(top-h-4>4?top-h-4:bottom+4,5,innerHeight-h-5)+'px';
}
function place(){
  const tiny=mini&&!morph;
  scale=Math.min([.86,1,1.2][f.prefs.scale],(innerWidth-12)/296);
  const w=tiny?148:296,h=tiny?52:68;
  const W=w*scale,H=h*scale;
  if(!pos)pos={x:innerWidth-W-(innerWidth<765?12:innerWidth*.036),y:innerHeight-H-(innerHeight<550?7:innerHeight*.042)};
  pos.x=clip(pos.x,4,innerWidth-W-4);pos.y=clip(pos.y,4,innerHeight-H-4);
  put(dock,W,H,pos.x,pos.y);put(hud,w,h,0,0,scale);
  office();anchor(quick);anchor(slip);
  const ww=clip(innerWidth-28,789,1032),hh=clip(innerHeight-28,559,686);
  const z=Math.min(1,(innerWidth-12)/ww,(innerHeight-12)/hh);
  put(desk,ww,hh,(innerWidth-ww*z)/2,(innerHeight-hh*z)/2,z);
}
function openTab(page='home'){
  if(!readyDesk){say('值班台正在准备，请稍候。');return}
  hideShort();view=page;drawer.hidden=false;place();
  desk.contentWindow.DutyView.receive(f,state(),publicProfile,page);
  baseline=f.version;pop(desk,18);desk.focus();
}
function foldPrep(){
  if(morph)return;
  hideShort();
  const r=dock.getBoundingClientRect();
  const left=r.left+r.width/2<innerWidth/2;
  morph={x:left?r.left:r.right,y:r.bottom,left,start:mini?1:0,amount:mini?1:0};
  pos={x:morph.x-(left?0:296*scale),y:morph.y-68*scale};place();
  hud.contentWindow.FoldAPI.drag(morph.amount,left);
}
function settle(target){
  foldPrep();morph.target=target;morph.seq=++seq;
  hud.contentWindow.FoldAPI.settle(target,morph.left,seq,motionOff());
}
function complete(id){
  if(!morph||morph.seq!==id)return;
  mini=morph.target;pos={x:morph.x-(morph.left?0:(mini?148:296)*scale),y:morph.y-(mini?52:68)*scale};
  morph=null;place();
}
function hideShort(){
  clearTimeout(slipID);slip.hidden=true;quick.hidden=true;pack=null;office();
}
function closeTab(){
  if(!view)return;
  drawer.hidden=true;desk.contentWindow.DutyView.visible(false);view='';baseline=0;office();
}
function notice(l){
  if(view||pack||pointer||f.prefs.privacy||f.prefs.compact||f.quiet)return;
  slip.dataset.mail=String(l.id||'');
  slip.querySelector('strong').textContent=l.title+'　·　新来信';
  slip.querySelector('span').textContent=l.text;slip.hidden=false;
  office();anchor(slip);pop(slip,12);clearTimeout(slipID);slipID=setTimeout(()=>{slip.hidden=true;office()},8000);
}
function short(id=0,animate=true){
  if(f.prefs.privacy){openTab('mail');return}
  const b=JSON.parse(quickPack(id,false));
  if(!b.id){hideShort();openTab('mail');return}
  clearTimeout(slipID);slip.hidden=true;
  const same=pack&&!quick.hidden&&JSON.stringify({...pack,read:0})===JSON.stringify({...b,read:0});
  pack=b;
  if(!same){
    quick.innerHTML=`<div class="head"><b>${esc(b.name)}</b><span>${esc(b.kind)}</span>${btn('hide','×')}</div>${b.subtitle?'<small>'+esc(b.subtitle)+'</small>':''}<p>${esc(b.text)}</p>
      ${b.options.map((o,i)=>btn('q'+o.id,o.label,i)).join('')}
      <div class="foot">${btn('whole','打开通讯')}${b.defer?btn('qdefer','请助理转交'):''}${b.quiet?btn('hush','静默 5 分钟'):''}</div>`;
    quick.hidden=false;office();anchor(quick);if(animate)pop(quick);
  }
  if(b.id&&!b.read)run({type:'openMail',id:b.id});
}
function draw(prev,animate=false){
  const s=dockRuntime.s,a=s.active;
  if(f.prefs.privacy||f.prefs.compact||f.quiet||f.state.toLowerCase().includes('paused')){clearTimeout(slipID);slip.hidden=true}
  if(f.prefs.privacy||f.prefs.compact)hideShort();
  if(readyRadio){
    if(mini!==f.prefs.compact&&(!morph||morph.target!==f.prefs.compact))settle(f.prefs.compact);
    if(!prev||prev.prefs.scale!==f.prefs.scale)place();
    hud.contentWindow.DockView.update(f);office();
  }
  if(view){
    const full=baseline!==f.version;
    desk.contentWindow.DutyView.receive(f,full?state():null,publicProfile);
    baseline=f.version;
  }
  if(prev?.version!==f.version){
    const hi=Assistant.greet(f.prefs,s.next-1,t);
    const messages={
      idle:[hi.title,hi.note,'安排值班'],
      active:['博士，我在。',Assistant.onDuty(a||{},f.prefs.tone),'打开值班台'],
      paused:['先歇一会儿吧。','时间已经替您停好了，等回来再接着写。','打开值班台'],
      report:['辛苦了，博士。',s.history[0]?.endNote,'查看交班简报'],
      rest:['走一走吧。','我也去接一杯水。','查看休息时间'],
      restPaused:['休息计时已暂停。','想好了再回来。','查看休息时间']
    };
    const lines=messages[f.state];
    el('hello').textContent=lines[0];el('aside').textContent=lines[1];el('cta').textContent=lines[2];
    el('timejump').querySelector('span').textContent=a?'跳到来信':s.report?'开始下一班':'直接体验来信';
    document.body.classList.toggle('still',motionOff());
    if(animate)pop(el('welcome'));
    if(pack)short(pack.id,false);
  }
  for(const e of f.events){
    if(e.kind==='peek')notice(e);
    if(e.kind==='notice'&&!view)say(e.text);
    if(e.kind==='done'||e.kind==='restDone')hideShort();
  }
}
function run(cmd,seconds=0){
  const prev=f;
  const current=performance.now(),dt=seconds||Math.max(0,(current-clock)/1000);clock=current;t+=dt*1000;
  f=JSON.parse(operate(cmd?JSON.stringify(cmd):'',dt,t));if(f.failed)throw new Error('offline session');
  if(cmd?.type==='start'&&f.active)closeTab();
  draw(prev,prev?.state!==f.state);
  return f;
}
function jump(done){
  hideShort();closeTab();const s=dockRuntime.s;
  if(s.rest){if(s.rest.paused)run({type:'toggle'});run(null,s.rest.left);if(done)return}
  if(!s.active&&s.report){if(done){openTab();return}run({type:'accept'});run({type:'start'});return}
  if(!s.active)run({type:'start'});
  if(s.active.paused)run({type:'toggle'});
  const a=s.active;
  if(done){run(null,a.goal-a.elapsed);openTab();return}
  const pending=Desk.currentMail(s);
  if(pending){short(pending.id);return}
  if(a.plan.length){
    run(null,Math.max(.01,a.plan[0]-a.elapsed+.01));
    if(slip.hidden){const current=Desk.currentMail(s);if(current)short(current.id);else say('这段时间没有新的来信。')}
  }else{
    const next=s.nextMail;run({type:'visit'});if(next!==s.nextMail)short(next);
  }
}
function guest(){
  const s=dockRuntime.s;
  if(!s.prefs.loft||s.prefs.compact||s.prefs.privacy||!s.prefs.mode||!s.prefs.peeks||s.active?.hush>s.active?.elapsed){
    say('请先展开办公室，开启预览并退出静默和隐私模式。');return;
  }
  hideShort();
  if(s.rest)run({type:'stopRest'});
  if(s.report)run({type:'accept'});
  if(!s.active)run({type:'start'});
  const a=s.active;
  if(!a)return;
  if(a.paused)run({type:'toggle'});
  let k=0;
  while(Office.offset(a,k)<=a.elapsed)k++;
  const at=Office.offset(a,k);
  if(at+60>=a.goal){say('这班来访结束啦，交班后再来看看吧。');return}
  run(null,at-a.elapsed+.2);
  if(f.office?.visit!=='chief')say('这次与来信错开了，稍后可在舰内进展里回看。');
}
function choose(k){
  const id=pack?.id||0;
  if(k==='guest')guest();
  else if(k==='open')openTab();
  else if(k==='reset')location.reload();
  else if(k==='letter'||k==='done')jump(k==='done');
  else if(k==='hide')hideShort();
  else if(k==='whole')openTab(id?'letter-'+id:'mail');
  else if(k==='hush'){hideShort();run({type:'quiet',value:'5'})}
  else if(k==='qassistant')openTab('amiya');
  else if(k==='qswitch')short();
  else if(k==='qvisit'){run({type:'visit'});short()}
  else if(k==='qbegin'){hideShort();run({type:'start'})}
  else if(k==='qlife')openTab('life');
  else if(k==='qplan'||k==='qreport')openTab();
  else if(k==='qwork')openTab('work');
  else if(k==='qtoggle')run({type:'toggle'});
  else if(k.startsWith('qcare-')){run({type:'care',id:+k.slice(6)});hud.contentWindow.DockView.motion('wave')}
  else if(k.startsWith('q')){if(k==='qdefer'){hideShort();run({type:'reply',id,value:'defer'})}else{run({type:'reply',id,value:k.slice(1)});hud.contentWindow.DockView.sent()}}
}
document.addEventListener('click',e=>{
  if(slip.contains(e.target)&&!slip.hidden){short(+slip.dataset.mail||0);return}
  const node=e.target.closest('[data-action]');if(node)choose(node.dataset.action);
  else if(e.target===drawer)closeTab();else if(!quick.contains(e.target))hideShort();
});
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(view)closeTab();else hideShort()}});
window.addEventListener('resize',()=>{pos=null;place()});
window.arrived=(source,cmd)=>{
  const k=cmd.type;
  if(k==='readyLoft'){loftReady=true;place();return}
  if(k==='office'){
    if(cmd.value==='greet')run({...cmd,type:'greet'});
    if(cmd.value==='log')openTab('officeLog');
    if(cmd.value==='assistant')openTab('amiya');
    return;
  }
  if(k==='readyHUD'){readyRadio=true;place();hud.contentWindow.DockView.update(f);wireDrag();return}
  if(k==='readyDesk'){readyDesk=true;return}
  if(k==='folded'){complete(cmd.id);return}
  if(source==='radio'&&performance.now()<suppressed)return;
  if(k==='open'){openTab(cmd.value);return}
  if(k==='quick'){if(pack)hideShort();else short(!slip.hidden?+slip.dataset.mail||0:0);return}
  if(k==='menu'){openTab('prefs');return}
  if(k==='hideDesk'){closeTab();return}
  if(k==='reset'){pos=null;place();return}
  if(k==='moveWindow')return;
  if(k.startsWith('api')||['storage','passthrough','export'].includes(k)){say('这项功能请在 Mac 版中使用。体验页完全离线。');return}
  run(cmd);
};
function wireDrag(){
  const child=hud.contentDocument;child.body.style.touchAction='none';
  const point=e=>{const b=hud.getBoundingClientRect();return [b.left+e.clientX*scale,b.top+e.clientY*scale]};
  child.addEventListener('pointerdown',e=>{
    if(e.button||pointer)return;
    const [x,y]=point(e);
    pointer={x,y,last:x,id:e.pointerId,box:{...pos},gem:e.clientY>=(mini?50:85)&&Math.abs(e.clientX-(mini?31:50))<(mini?15:17)};
    e.target.setPointerCapture(e.pointerId);
  },true);
  child.addEventListener('pointermove',e=>{
    const p=pointer;if(!p||p.id!==e.pointerId)return;
    const [x,y]=point(e),dx=x-p.x,dy=y-p.y;
    if(!p.drag&&Math.hypot(dx,dy)<4)return;
    if(!p.drag&&Math.abs(dy)>Math.abs(dx)*1.1)p.gem=false;
    p.drag=true;hideShort();
    if(p.gem){
      foldPrep();const amount=clip(morph.start+dx*(morph.left?-1:1)/(145*scale),0,1);
      morph.amount=amount;hud.contentWindow.FoldAPI.drag(amount,morph.left);
    }else{
      hud.contentWindow.DockView.moving(true,x-p.last);pos={x:p.box.x+dx,y:p.box.y+dy};place();
    }
    p.last=x;
  },true);
  function end(e){
    if(!pointer||pointer.id!==e.pointerId)return;
    const p=pointer;pointer=null;if(!p.drag)return;
    suppressed=performance.now()+120;
    if(p.gem&&morph){const goal=morph.amount>.5;settle(goal);run({type:'pref',key:'compact',value:goal})}
    else{
      const r=dock.getBoundingClientRect();
      if(pos.x<30)pos.x=12;if(pos.y<30)pos.y=12;
      if(r.right>innerWidth-30)pos.x=innerWidth-r.width-12;
      if(r.bottom>innerHeight-30)pos.y=innerHeight-r.height-12;
      place();hud.contentWindow.DockView.moving(false);
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])child.addEventListener(event,end,true);
  child.addEventListener('keydown',e=>{if(e.key==='Escape')hideShort()});
}
loadDesk('');run();
// Use one object URL per local image. Keep large data strings out of iframe attributes.
const imageURLs=new Map();
function decodeBytes(s){
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
for(const [key,data] of Object.entries(@@PNG_DATA@@))imageURLs.set(key,URL.createObjectURL(new Blob([decodeBytes(data)],{type:key.endsWith('.jpg')?'image/jpeg':'image/png'})));
function from64(s){return new TextDecoder().decode(decodeBytes(s)).replace(/__LOCAL_IMAGE_([\w.-]+\.(?:png|jpg))__/g,(_,name)=>imageURLs.get(name))}
loft.srcdoc=from64('@@LOFT@@');
hud.srcdoc=from64('@@HUD@@');
desk.srcdoc=from64('@@DESK@@');
setInterval(()=>run(),1000);
