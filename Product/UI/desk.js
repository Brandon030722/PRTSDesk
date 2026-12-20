'use strict';
const $=id=>document.getElementById(id);
const page=$('page'),layer=$('layer'),drafts=new Map();
let frame=null,state=null,link={},activePage='home',modal='',tab='general',viewOn=true,selection=0,person=0,logId=0,jobFilter=-1,search='',subList=0,tag='all',picked=0,trail='',word='',pending=null,ephemeral=null;
const noteDrafts=new Map();
let workDraft='',taskDraft=0,editor=null,customTime=0,isTyping=false,memo='',tipTimer=0,lastSettings='';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const timer=n=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60));
const hhmm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const stamp=t=>{const d=new Date(t);return (d.getMonth()+1)+' 月 '+d.getDate()+' 日'};
const spanTime=(n=0)=>n>=3600?Math.floor(n/3600)+' 小时'+(Math.floor(n/60%60)?' '+Math.floor(n/60%60)+' 分钟':''):n>=60?Math.floor(n/60)+' 分钟':Math.floor(n)+' 秒';
const endTime=(mins=0)=>{let t=frame.now+mins*60000;return (Desk.day(t)!==Desk.day(frame.now)?'次日 ':'')+hhmm(t)};
const post=(type,data={})=>{let payload={type,...data};if(window.webkit?.messageHandlers?.desk)return webkit.messageHandlers.desk.postMessage(payload);if(window.testBridge)window.testBridge(payload)};
const send=(type,id=0,value,more={})=>post(type,{id,value,...more});
const pref=(key,value)=>post('pref',{key,value});
function toast(s){clearTimeout(tipTimer);$('tip').textContent=s;$('tip').classList.add('up');tipTimer=setTimeout(()=>$('tip').classList.remove('up'),2600)}
const idbtn=(type,body,value,cls='',attrs='')=>`<button type="button" data-do="${type}"${value!==undefined?' data-v="'+esc(value)+'"':''} class="${cls}" ${attrs}>${body}</button>`;
const round=(kind,symbol,label,value,extra='')=>idbtn(kind,icon(symbol,18),value,'round '+extra,`aria-label="${esc(label)}" title="${esc(label)}"`);
const btn=(kind,text,symbol,value,cls='soft')=>idbtn(kind,(symbol?icon(symbol,16):'')+esc(text),value,cls);
const marker=(i,size=23)=>`<span class="jobmark">${icon('job'+i,size)}</span>`;
const segments=(items,selected,action)=>`<div class="switches">${items.map((s,i)=>idbtn(action,esc(s),i,i===selected?'isOn':'','aria-pressed="'+(i===selected)+'"')).join('')}</div>`;
const quietLabel=['静默','轻声','热闹'],quietIcon=['quiet','bell','loud'];
const query=()=>state.letters.find(m=>m.id===selection);
function header(){
  const text=`<div class="mast" data-drag="true">${prism}<b>PRTS</b><span>博士值班室</span></div>
    <nav aria-label="主导航">${[['home','值班'],['mail','通讯'],['life','舰内'],['users','干员'],['note','手记']].map(([key,text],idx)=>idbtn('nav',icon(key)+text+(key==='mail'&&frame.unread&&!frame.prefs.privacy?'<sup class="unreadCount">'+Math.min(99,frame.unread)+'</sup>':''),key,activePage===key?'now':'','title="'+text+'　⌘'+(idx+1)+'" '+(activePage===key?'aria-current="page"':''))).join('')}${idbtn('notebook',icon('book')+'记忆',-1,'bookOpen','aria-label="全部记忆" title="全部记忆　⌘6"')}</nav>
    <div class="tools">${idbtn('tour',icon('tutorial',17)+'<span>教程</span>',0,'tourOpen','aria-label="高亮教程" title="高亮教程"')}${round('nav','sliders','偏好设置','prefs',activePage==='prefs'?'now':'')}${round('close','min','收回桌角')}</div>`;
  if($('header').innerHTML!==text&&$('header').dataset.render!==activePage+'_'+frame.unread+'_'+frame.prefs.privacy){
    $('header').innerHTML=text;$('header').dataset.render=activePage+'_'+frame.unread+'_'+frame.prefs.privacy;
  }
}
function showIntro(){
  const a=state.active,r=state.history[0],p=state.prefs;
  const greeting=Assistant.greet(p,state.next-1,frame.now);
  const running=frame.active;
  let title=greeting.title,note=greeting.note;
  if(state.report&&r){title='辛苦了，博士。';note=r.endNote}
  else if(a){title=a.paused?'先歇一会儿吧。':a.hush>a.elapsed?'这会儿，交给我。':'博士，我在。';note=Assistant.onDuty(a,p.tone,state)}
  else if(state.rest){title='一起去走走吧。';note='终端留在桌上就好。休息结束后，我们再决定下一件事。'}
  const source=a&&note&&note===Conversation.greeting(state,a)&&Conversation.shown(state,0,a.chatOpening)?.sources.at(-1);
  const echo=a?.echo||state.reminder;
  const buddy=a?a.buddy:state.report?r?.buddy:state.buddy;
  return `<section class="welcome">
      <div>
      ${idbtn('scene',`<i class="pip"></i>罗德岛&ensp;·&ensp;博士办公室<time id="wall">${hhmm(frame.now)}</time>${icon(Flow.night?'job7':'sun',14)}`,undefined,'location','title="点击切换日夜布景"')}
      ${echo&&!state.report?idbtn('echo',icon('book',15)+'<span>上班回音　'+esc(echo)+'</span>'+icon('next',14),undefined,'timelinePeek'):''}${keepsakes()}
      </div>
      <div class="greeting">
        <div class="row from">${idbtn('profile','',0,'assistantFace','aria-label="阿米娅档案"')}<span class="badge">首席助理</span>阿米娅<i></i>${buddy>0?idbtn('profile',icon('users',13)+'搭档 · '+esc(crew[buddy].name),buddy,'partner'):'<span class="eyebrow">AMIYA</span>'}</div>
        <h1>${esc(title)}</h1>
        <p id="words">${esc(note)}</p>
        <div class="buttons">
          ${source?btn('read','接着聊','message',source,'pill'):btn('direct','发消息','message',0,'pill')+btn('talk','陪我一会儿',null,null,'pill')}
          ${a?btn('log','舰内进展','signal',null,'pill'):state.report?btn('log','当班记录','note',null,'pill'):btn('work','工作清单'+(state.work.filter(w=>!w.done).length?' · '+state.work.filter(w=>!w.done).length:''),'list',null,'pill')}
        </div>
      </div>
    </section>`;
}
function quietButton(){
  const i=state.prefs.mode;
  return idbtn('quietSheet',icon(quietIcon[i],15)+(state.active?.hush>state.active?.elapsed?'暂时静默':quietLabel[i])+icon('down',13),undefined,'pill','aria-label="来信提醒设置"');
}
function chosenWork(){
  const a=state.active;
  const j=state.work.find(w=>w.id===(a?a.work:state.plan.work));
  if(j)return `<div class="queueField">${round('checkWork',j.done?'check':'circle',j.done?'重新打开工作':'标记完成',j.id,j.done?'now':'')}${idbtn('work',esc(j.text),undefined,'flexible ell '+(j.done?'strike':''))}<span class="divider"></span>${round('work','list','工作清单')}</div>`;
  return `<div class="queueField">${icon('edit',17)}<input id="workDraft" maxlength="64" autocomplete="off" aria-label="这班想完成的工作" placeholder="这班想做什么？（选填）" value="${esc(workDraft)}"><span class="divider"></span>${round('work','list','打开工作清单')}</div>`;
}
function jobButton(a=state.active){
  const t=a?a.task:state.prefs.task,sc=stories[a?a.scenario:Desk.storyFor(state)];
  return idbtn('jobs',marker(t)+`<span class="flexible"><span class="title">${jobs[t]}</span><span class="desc ell">${a?a.returned?'已办 · '+sc.place:a.dispatched?'进行中 · '+sc.place:sc.options[a.route].choice:sc.title}</span></span>${icon('next',17)}`,undefined,'slot');
}
function plan(){
  const p=state.prefs,num=customTime||p.minutes,sel=[25,50,90].indexOf(num);
  return `<section class="glass console plan" aria-label="安排值班">
    <div class="line headerline"><h2>安排值班</h2>${quietButton()}</div>
    ${jobButton()}
    <div class="wheel">
      <div class="line reading">
       ${idbtn('timeInput',`<b id="amount">${num}</b><span>分钟</span>`,undefined,'amount','title="输入分钟数"')}
       <div class="eta"><small>预计交班</small><b id="eta">${endTime(num)}</b></div>
      </div>
      <div class="rulerWrap">${round('delta','min','减少一分钟',-1)}
        <div class="ruler" id="ruler" role="slider" tabindex="0" aria-label="拖动或滚动调整分钟数" aria-valuemin="5" aria-valuemax="240" aria-valuenow="${num}"><canvas></canvas><i class="needle"></i></div>
        ${round('delta','plus','增加一分钟',1)}</div>
      ${segments(['25 分钟','50 分钟','90 分钟','自定'],sel===-1?3:sel,'preset')}
    </div>
    ${chosenWork()}
    ${idbtn('start','开始值班'+icon('arrow',23),undefined,'action split')}
  </section>`;
}
function updateMinutes(n){
  if(!$('amount'))return;
  customTime=n;$('amount').textContent=n;$('eta').textContent=endTime(n);
  const i=[25,50,90].indexOf(n);
  for(const b of page.querySelectorAll('[data-do="preset"]')){
    const yes=+b.dataset.v===(i===-1?3:i);
    b.classList.toggle('isOn',yes);b.setAttribute('aria-pressed',yes);
  }
}
function saveMinutes(n){
  customTime=0;
  if(state.prefs.minutes!==n)pref('minutes',n);
}
function live() {
  const a=state.active,r=state.rest,current=a||r;
  const m=Desk.currentMail(state)||state.letters.find(m=>m.shift===a?.id);
  const stage=a?.timeline.at(-1);
  if(!current)return '';
  return `<section class="glass console live">
    <div class="line headerline"><h2>${r?'离桌休息':a.paused?'值班暂停':'值班中'}</h2>${r?icon('tea',24):quietButton()}</div>
    <div class="liveClock">
      <div class="line"><span class="remaining" id="remaining">${timer(frame.left)}</span>
      ${a&&a.goal<14400?btn('extend','5 分钟','plus',undefined,'pill'):''}</div>
      <div class="bar"><i id="progress" style="width:${Math.min(100,frame.fraction*100)}%"></i></div>
      <div class="line"><small>${a?'第 '+String(a.id).padStart(2,'0')+' 班':'休息倒计时'}</small><small id="endClock">${current.paused?'时间已停住':endTime(frame.left/60)+(a?' 交班':' 休息结束')}</small></div>
    </div>
    ${a?jobButton()+chosenWork()+idbtn(m?'read':'log',
      `<span class="line"><span class="gap">${icon(m?'mail':'signal',16)}${m?esc(crew[m.who].name)+(m.branch?' · 留言':' · 来信'):esc(stage.title)}</span>${icon('next',14)}</span>
       <span class="liveNote">${esc(m?Desk.textOf(m,state).thread.at(-1)[1]:stage.text)}</span>`,m?.id,'snippet'):`<div class="breakArt">${icon('tea',62)}<p>休息时不累计工作时长。<br>结束后由你决定什么时候开始下一班。</p></div>`}
    <div class="footerline">${btn('toggle',current.paused?'继续':'暂停',current.paused?'play':'pause',null,'action')}${btn(r?'stopRest':'endAsk',r?'结束休息':'提前交班',r?'close':'stop')}</div>
  </section>`;
}
function report(){
  const a=state.history[0];if(!a)return plan();
  const incoming=state.letters.filter(m=>m.shift===a.id&&!m.custom?.direct);
  return `<section class="glass console report">
     <div class="line headerline"><h2>交班简报</h2><small>${hhmm(a.started)} – ${hhmm(a.ended)}</small></div>
     <div class="reportTime"><div class="eyebrow">${a.early?'已提前交班':'本班专注时长'}</div><strong>${spanTime(a.elapsed)}</strong>${a.label?`<p class="ell">${esc(a.label)}</p>`:''}</div>
     <div class="summary"><b>${jobs[a.task]}</b><p>${esc(a.result)}</p>
     ${incoming.length?btn('read',incoming.map(m=>crew[m.who].name).slice(0,3).join('、')+(incoming.length>3?' 等':'')+' · '+incoming.length+' 封信','mail',incoming[0].id,'key'):''}</div>
     ${idbtn('souvenir',marker(a.task)+`<span class="flexible"><span class="desc">桌上留下</span><b>${esc(a.kept)}</b></span>${icon('next')}`,a.id,'slot')}
     <div class="footerline">${btn('accept','收下简报','check',null,'action')}${btn('rest','休息 '+state.prefs.breakMinutes+' 分钟','tea')}</div>
   </section>`;
}
function home(){
  return `<div class="home">${showIntro()}${objects()}${state.active||state.rest?live():state.report?report():plan()}</div>`;
}
function timeOnly(){
  if($('remaining')){
    $('remaining').textContent=timer(frame.left);
    $('progress').style.width=(frame.fraction*100).toFixed(3)+'%';
    $('endClock').textContent=(state.active||state.rest)?.paused?'时间已停住':endTime(frame.left/60)+(state.active?' 交班':' 休息结束');
  }
  if($('wall'))$('wall').textContent=hhmm(frame.now);
  if($('eta'))$('eta').textContent=endTime(customTime||frame.prefs.minutes);
  if($('words')&&state.active)$('words').textContent=Assistant.onDuty(state.active,state.prefs.tone,state);
  if($('nowSpent')){
    const changed=$('nowSpent').textContent!==spanTime(state.total);
    if(changed){
      $('nowSpent').textContent=spanTime(state.total);
      const g=page.querySelector('.graph');if(g)g.outerHTML=focusGraph();
    }
  }
  if($('deadline'))Planner.sync();
  if($('talkClock')&&state.active)$('talkClock').textContent='值班中 · '+timer(frame.left);
}
function preserve(container,html,motion) {
  const field=document.activeElement;
  const focused=container.contains(field);
  const ident=focused?field.id:'',op=focused?field.dataset.do:'',val=focused?field.dataset.v:null;
  const text=focused&&field.matches('input:not([type=number]),textarea')?{start:field.selectionStart,end:field.selectionEnd,v:field.value}:null;
  const oldScroll=Array.from(container.querySelectorAll('.scroll,[data-scroll]')).map(el=>el.scrollTop);
  container.innerHTML=html;
  if(!motion){
    container.querySelectorAll('.scroll,[data-scroll]').forEach((el,i)=>{if(oldScroll[i])el.scrollTop=oldScroll[i]});
    const newField=ident?container.querySelector('#'+CSS.escape(ident)):op?Array.from(container.querySelectorAll('button')).find(b=>b.dataset.do===op&&b.dataset.v===val):null;
    if(newField&&(!modal||container===layer)){
      if(ident==='writeInput'){
        const sameDraft=text&&field.dataset.letter===newField.dataset.letter&&text.v===newField.value;
        if(sameDraft)newField.setSelectionRange(text.start,text.end);
        else newField.setSelectionRange(newField.value.length,newField.value.length);
      }
      if(text&&ident!=='providerKey'&&ident!=='writeInput'){newField.value=text.v;newField.setSelectionRange(text.start,text.end)}
      newField.focus({preventScroll:true});
    }
  }
}
function render(motion=false) {
  if(!state||!viewOn)return;
  if(activePage==="mail"&&Chat.deferRender())return;
  Flow.sync(frame,activePage,viewOn);header();
  const paint=({home,life:ShipView.paint,users:contacts,mail:mailbox,note:journal,prefs:preferences})[activePage]||home;
  preserve(page,paint(),motion);
  Flow.setupRuler($('ruler'),customTime||state.prefs.minutes,updateMinutes,saveMinutes);
  if(motion){Flow.transition(page.firstElementChild,'enter',225);if(activePage==='home')Flow.transition(page.querySelector('.console'),'pop',295)}
  if(activePage==='home')positionItems();
  if(activePage==='life')ShipView.bind();if(activePage==='users')bindList();
  if(activePage==='mail'){Chat.bind();if(motion)$('paperBody')?.scrollTo(0,99999)}
  if(activePage==='note')bindLogs();
  if(activePage==='prefs'&&tab==='link')bindAPI();
  timeOnly();Tour.reflow();
}
function openSheet(key,value,animate=true) {
  if(!modal)trail=actionButton||document.activeElement;
  if(key==='log'&&key!==modal){shipFilter=0;roomName=''}
  if(key==='work'&&key!==modal){editor=null}
  if(key==='souvenir'&&value)logId=+value;
  if(key==='jobs'&&key!==modal)taskDraft=state.active?.task??state.prefs.task;
  modal=key;
  renderSheet(animate);
}
function renderSheet(animate) {
  if(!modal)return;
  const spec=sheetContents(modal);
  if(!spec){closeSheet();return}
  const [title,body,cls='']=spec;
  preserve(layer,`<div class="veil"><section role="dialog" aria-modal="true" aria-label="${esc(title)}" class="glass sheet ${cls}"><div class="line"><h2>${esc(title)}</h2>${(modal==='notebook'||modal==='bond'&&!body.includes('data-do="bondConfirm"'))?btn('tour','使用指南','info',undefined,'pill sheetGuide'):''}${round('dismiss','close','关闭')}</div><div class="sheetBody scroll">${body}</div></section></div>`,animate);
  page.inert=$('header').inert=true;
  if(modal==='eraseBook'||modal==='clearOnline'){
    const erase=layer.querySelector('.dangerErase');
    erase.disabled=true;setTimeout(()=>{erase.disabled=false},550);
  }
  if(animate){
    Flow.transition(layer.querySelector('.sheet'),'pop',240);
    const field=layer.querySelector('[autofocus]');
    if(field){field.focus({preventScroll:true});if(field.select)field.select()}
    else layer.querySelector('button')?.focus({preventScroll:true});
  }
  bindSheet();if(modal===`notebook`)ShipView.bind(layer);Tour.reflow();
}
function closeSheet() {
  Tour.stop();const book=modal==='notebook';if(book)ShipView.closeBook();modal='';page.inert=$('header').inert=false;
  layer.innerHTML='';editor=null;
  if(book&&activePage==='life')render();
  if(trail){
    const target=trail.isConnected?trail:[...document.querySelectorAll('button[data-do]')].find(b=>b.dataset.do===trail.dataset.do&&b.dataset.v===trail.dataset.v);
    target?.focus({preventScroll:true});
  }
  trail='';
}
function resumeMail(){
  Folio.reset('mail');subList=0;
  if(!query()||(!drafts.has(selection)&&pending?.id!==selection))selection=(state.letters.find(m=>!m.read)||currentOrFirst())?.id||0;
  if(selection)Folio.link('mail',selection);
}
function change(view,animate=true) {
  if(modal)closeSheet();
  if(!['home','life','users','mail','note','prefs'].includes(view))view='home';
  if(activePage==='home'&&view!=='home')Flow.ruler?.flush();
  if(view==='mail'&&activePage!=='mail')resumeMail();
  if(view==='note'&&activePage!=='note'){Folio.reset('log');logId=state.history[0]?.id||0}
  if(view!=='prefs')apiOrigin=0;
  activePage=view;render(animate);readIfNeeded();
}
function currentOrFirst(){return Desk.currentMail(state)||state.letters[0]}
function readIfNeeded(){if(viewOn&&activePage==='mail'&&Folio.visibleMail()&&query()&&!query().read)send('openMail',selection)}
let directTarget=-1;
function direct(i){
  if(!Life.staff.includes(i)||state.muted.includes(i)){toast('先在档案里恢复来信。');return}
  const threads=state.letters.filter(m=>m.who===i&&!m.custom?.review);
  const mail=threads.find(m=>m.id===selection&&drafts.has(m.id))||threads.find(m=>drafts.has(m.id))||threads.find(m=>pending?.id===m.id)||threads[0];
  if(!mail){
    if(link.localOnly){toast('离线体验请先预约来信。');return}
    directTarget=i;send('direct',i);return;
  }
  directTarget=-1;openMessage(mail.id);$('writeInput')?.focus({preventScroll:true});
}
function openMessage(id,turn=0) {
  if(modal)closeSheet();
  apiOrigin=0;selection=+id||0;
  if(!state.keep.includes(selection))subList=0;
  if(!selection)Folio.reset('mail');else Folio.link('mail',selection);
  const same=activePage==='mail';activePage='mail';
  render(!same);readIfNeeded();
  if(same)Flow.transition($('paperBody'),'message');
  const box=$('paperBody'),answer=turn&&box?.querySelectorAll('.bubble.net')[turn-1];
  if(answer){
    const question=answer.previousElementSibling;
    const focus=question?.classList.contains('out')?question:answer;
    box.scrollTop+=focus.getBoundingClientRect().top-box.getBoundingClientRect().top-12;
    for(const bubble of new Set([focus,answer]))bubble.classList.add('fromMemory');
  }else box?.scrollTo(0,99999);
}
function querySafe(){return state?query()?.branch:null}
function receive(f,s,config,nav) {
  const old=frame,prior=querySafe(),box=$('paperBody');
  const follow=box&&box.scrollHeight-box.scrollTop-box.clientHeight<50;
  if(s&&state?.affection&&s.affection.serial!==state.affection.serial&&!s.prefs.privacy){
    const person=Object.keys(s.affection.by).find(k=>{
      const b=s.affection.by[k],prev=state.affection.by[k];
      return b.decision!==prev?.decision||b.deferred&&!prev?.deferred;
    });
    if(person){
      const b=s.affection.by[person],name=crew[person].name;
      toast(b.deferred?'已收起。点「等你回应」可以再看。':b.friends?'你和'+name+'仍是朋友，好感和往事已保留。':'你和'+name+'成为恋人了。');
    }
  }
  frame=f;
  if(config)link=config;
  if(s)state=s;
  if(!state)return;
  if(state.active){
    const current=state.work.find(t=>t.id===state.active.work);
    if(current&&!s)current.seconds+=Math.max(0,f.elapsed-state.active.elapsed);
    state.active.elapsed=f.elapsed;
  }
  if(f.total!=null)state.total=f.total;
  if(f.counters)Object.assign(state.stats,f.counters);
  if(state.rest)state.rest.left=f.left;
  if(f.error)$('alert').textContent=f.error;else $('alert').textContent='';
  if(f.events)for(const e of f.events){if(e.kind==='notice')toast(e.text);if(e.kind==='restDone')toast('休息结束了。下一班等你决定。')}
  if(s&&directTarget>=0&&state.letters.some(m=>m.who===directTarget&&!m.custom?.review)){
    const target=directTarget;directTarget=-1;
    if(viewOn&&!nav){direct(target);return}
  }
  if(ephemeral?.door && s && viewOn&&!nav) {
    const expected=ephemeral.door;ephemeral=null;
    const hit=state.letters.find(x=>x.id===expected);
    if(hit){openMessage(hit.id);return}
  }
  if(nav){
    Tour.stop();viewOn=true;
    if(nav==='officeLog'){change('home');if(state.active)openSheet('log');return}
    if(nav==='mail'&&activePage==='mail')resumeMail();
    if(nav==='prefs')tab='general';
    if(nav.startsWith('letter-')){openMessage(+nav.slice(7));return}
    if(nav==='work'){change('home');openSheet('work')}else change(nav);return;
  }
  if(!viewOn)return;
  Flow.sync(f,activePage,viewOn);
  if(!s&&old){if(activePage==='life'&&Math.floor(old.now/60000)!==Math.floor(f.now/60000))render();else timeOnly();return}
  const ended=old&&old.active&&!frame.active&&!!state.report;
  if(ended&&modal==='endAsk')closeSheet();
  if(activePage==='home'&&old?.state==='idle'&&frame.state==='idle'&&old.prefs.minutes!==frame.prefs.minutes&&old.prefs.task===frame.prefs.task&&!modal&&$('ruler')){
    // A committed throw is acknowledged without invalidating pointer capture or an in-progress edit.
    timeOnly();return;
  }
  if(activePage==='prefs'&&tab==='link'&&$('providerHost')){header();if(modal==='notebook')renderSheet(false);Tour.reflow();if(link.lastMessage)toast(link.lastMessage);return}
  render(old?.state!==frame.state&&activePage==='home');
  if(modal&&!['timeInput','untilInput','note','endAsk','confirmRemove','clearOnline','forgetKey','help'].includes(modal))renderSheet(false);
  if(ended&&activePage!=='home')toast('已交班，简报留在值班台。');
  if(activePage==='mail'&&old?.version!==f.version){readIfNeeded()
    if((follow||prior!==query()?.branch)&&!Chat.deferRender()){$('paperBody')?.scrollTo(0,99999);Flow.transition($('paperBody')?.lastElementChild,'message')}
  }
}
function visible(on){
  viewOn=on;
  if(!on){
    Tour.stop();clearDraftKey();if($('providerKey'))$('providerKey').value='';
    Flow.ruler?.flush();
  }
  if(frame)Flow.sync(frame,activePage,on);
}
function finishDraft(startToo=false){
  const text=workDraft.trim();
  if(text){
    if(state.work.filter(w=>!w.done).length>=30){toast('清单里还有 30 项。勾掉一件再添加。');return false}
    workDraft='';send('addWork',0,text);
  }
  return true;
}
function action(type,value,node){
  const n=Number(value);
  switch(type){
    case 'tour':Tour.start();break;
    case 'close':Flow.ruler?.flush();post('hideDesk');break;
    case 'nav':if(value==='prefs')tab='general';change(value);break;
    case 'dismiss':closeSheet();break;
    case 'scene':{const dark=Flow.night;pref('scene',dark?1:2);toast(dark?'切换到白天布景':'切换到夜间布景');break}
    case 'takeTea':case 'deskNote':case 'objectLog':case 'sticky':case 'radioLine':touchScene(type);break;
    case 'quietSheet':case 'endAsk':case 'help':case 'work':case 'log':case 'timeInput':case 'jobs':case 'echo':case 'souvenir':case 'talk':
      Flow.ruler?.flush();openSheet(type,n);break;
    case 'preset':if(n===3){Flow.ruler?.flush();openSheet('timeInput')}else Flow.ruler?.to([25,50,90][n]);break;
    case 'delta':Flow.ruler?.delta(n);break;
    case 'start':{
      Flow.ruler?.flush();if(!finishDraft(true))return;
      post('start');break;
    }
    case 'toggle':case 'accept':case 'stopRest':case 'rest':case 'extend':post(type);break;
    case 'direct':direct(n);break;
    case 'read':if(ShipView.act(type,value,node)===false)openMessage(n);break;
    case 'checkWork':send('checkWork',n);break;
    default:if(ShipView.act(type,value,node)===false)panelAction(type,value,node);
  }
}
let actionButton=null;
document.addEventListener('click',event=>{
  const t=event.target;
  if(t.classList.contains('veil')){
    if(modal==='eraseBook'&&layer.querySelector('.dangerErase:disabled'))return;
    closeSheet();return;
  }
  const el=t.closest('[data-do]');
  if(el&&!el.disabled){actionButton=el;try{action(el.dataset.do,el.dataset.v,el)}finally{actionButton=null}}
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='workDraft')workDraft=t.value;
  if(t.id==='crewQuery'){search=t.value;updateList()}
  if(t.id==='noteText'||t.id==='carryNote')noteDrafts.set(logId,{text:$('noteText').value,carry:!!$('carryNote')?.checked});
  if(t.id==='writeInput')Chat.edit(t);
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229)return;
  const field=e.target;
  if(!modal&&(e.metaKey||e.ctrlKey)&&!e.altKey&&/^[1-6]$/.test(e.key)){
    e.preventDefault();if(e.key==='6')action('notebook','-1');else change(['home','mail','life','users','note'][+e.key-1]);return;
  }
  if((e.metaKey||e.ctrlKey)&&e.key==='f'){
    const field=(modal?layer:page).querySelector('#noteFind,#mailFind,#crewQuery,#lifeQuery,#logFind');
    if(field){e.preventDefault();field.focus();field.select();return}
  }
  if(e.key==='Escape'){
    e.preventDefault();
    if(field.matches('#noteFind,#mailFind,#crewQuery,#lifeQuery,#logFind')&&field.value){
      field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    if(modal)closeSheet();else if(activePage!=='home')change('home');else post('hideDesk');return;
  }
  if(e.key==='Enter'){
    if(!e.shiftKey&&field.id==='writeInput'){e.preventDefault();if(!e.repeat)panelAction('sendAPI');return}
    const form={deadline:'untilStart',minuteInput:'minuteOK',workEntry:'addWork',editWork:'editOK',workDraft:'commitWork',crewQuery:'findFirst'};
    if(form[field.id]){e.preventDefault();if(field.id==='workDraft')finishDraft();else panelAction(form[field.id]);return}
    if((e.metaKey||e.ctrlKey)&&field.id==='noteText'){e.preventDefault();panelAction('saveNote');return}
  }
  if(modal&&e.key==='Tab'){
    const items=[...layer.querySelectorAll('button:not(:disabled),input,textarea,select,[tabindex="0"]')];
    const i=items.indexOf(field);if(e.shiftKey&&i===0||!e.shiftKey&&i===items.length-1){e.preventDefault();items[e.shiftKey?items.length-1:0]?.focus()}
  }
});
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea'))e.preventDefault()});
document.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.target.closest('header')&&!e.target.closest('button,nav'))post('moveWindow');
});
window.DutyView={receive,visible,toast,apiResponse:(data)=>apiResponse(data),dismiss:()=>{if(Tour.active)Tour.stop();else if(modal)closeSheet();else post('hideDesk')}};
post('readyDesk');
