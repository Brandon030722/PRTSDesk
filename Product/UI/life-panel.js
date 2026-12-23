'use strict';
const ShipView=(()=>{
 let archiveCheck='',owner=-1,removing=0,needle='',onlyPlans=false;
 function actions(n){
   if(state.active?.paused)return btn('resumeLife','继续值班','play',0,'soft');
   return ['go','later','stop'].map((k,i)=>idbtn('planNow',esc([n.plot.choice,'下次再约','这次算了'][i]),k,i?'pill':'soft commitPlan','data-note="'+n.id+'" data-mail="'+n.thread+'"')).join('');
 }
 let underneath=null;
 function filterState(){return {owner,needle,onlyPlans,removing,archiveCheck}}
 function restore(saved){({owner,needle,onlyPlans,removing,archiveCheck}=saved)}
 function closeBook(){
   if(!underneath)return;
   restore(underneath);underneath=null;
 }
 function sheet(){
   const l=state.life;
   const assistantBook=(owner===-1||owner===0)&&(Life.rhythm(l)||l.notes.length)?`<details class="dataUse"><summary>助理值班手记（${l.notes.length} 条）${Life.rhythm(l)?' · 常来值班 '+esc(Life.rhythm(l)):''}</summary>${l.notes.map(n=>{const t=Life.memory(n.key);return `<article class="passage"><div class="lifeMeta">第 ${n.id} 班 · ${n.key[0]==='q'?'一起约好':n.key[0]==='c'?'桌边说过':'值班记录'}</div><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p></article>`}).join('')||'<small>暂无值班手记。</small>'}</details>`:'';
   const body=state.prefs.privacy?'<p>隐私模式下，记忆和旧信整理已隐藏。</p>'+btn('nav','打开设置','sliders','prefs'):l.enabled?sharedNotes()+assistantBook+`<div class="line bookFooter"><small>清空会移除所有干员的共同记忆与助理手记，保留原信与关系。</small>${btn('lifeForget','清空并停止记忆',null,0,'key')}</div>`:`<div class="lifeMemory"><h3>共同记忆已关闭</h3><p>开启后，干员会各自记住私聊中的偏好与约定，原有信件和关系不受影响。</p>${btn('lifeForget','开启共同记忆',null,0,'soft')}</div>`;
   return ['共同记忆',body,'notebookSheet'];
 }
 function pendingPeople(){
   return new Set(state.letters.filter(m=>Conversation.batch(state,m)).map(m=>m.who));
 }
 function scope(){
   return JSON.stringify([owner,link.host,link.model,Conversation.count(state,owner),state.dialogue.epoch,
     state.letters.filter(m=>owner<0||m.who===owner).map(m=>Conversation.batch(state,m)).filter(Boolean)]);
 }
 function archive(){
   const count=Conversation.count(state,owner),busy=link.sorting;
   if(archiveCheck&&(busy||archiveCheck!==scope()))archiveCheck='';
   const action=archiveCheck?btn('cancelArchive','取消',null,0,'pill'):busy?btn('stopHistory','暂停整理',null,0,'soft'):count&&link.host?idbtn('sortHistory','补整理 · '+count+' 批',owner,'soft','aria-label="'+(owner===-1?'整理全部旧信':'整理个人旧信')+'" '+(link.busy?'disabled':'')):!link.host&&!link.localOnly?btn('apiSettings','连接接口','link'):''; 
   const hint=busy?'可暂停，下次从未完成的批次继续。':count&&link.host?'将按人发送旧信、对话和本人已有记忆至 '+esc(link.host)+' · '+esc(link.model)+'，预计 '+count+' 次请求，按接口计费。':count?'连接自己的接口后，可把过去的信整理成记忆。':'没有待整理的旧信。';
   if(!busy&&!count&&!link.progress)return '';
   return `<div class="archiveBox"><div class="line"><b>${busy?'正在整理':owner<0?'所有干员的旧信':esc(crew[owner].name)+'的旧信'}</b>${action}</div><small>${!archiveCheck&&count&&link.host&&!busy?'可选 · 补查遗漏，会额外计费。搜索只影响显示。':hint}</small>${archiveCheck?`<div class="archiveApprove"><p>搜索和约定筛选只改变显示。将整理${owner<0?'全部 '+pendingPeople().size+' 位干员':esc(crew[owner].name)}的旧信，共 ${count} 批。</p>${btn('approveArchive','确认发送并整理',null,owner,'soft')}</div>`:''}${link.progress?'<small role="status">'+esc(link.progress)+'</small>':''}</div>`;
 }
 let view='news',query='',only=false,filter=-1;
 function question(a){
   if(!a||a.paused)return '';
   const t=Life.talks[a.question??0];
   if(a.datePlan)return `<div class="lifeQuestion"><small>你说 · ${esc(Life.response(a,0))}</small><p>阿米娅 · ${esc(Life.response(a,1))}</p></div>`;
   return `<div class="lifeQuestion"><p>${esc(t[0])}</p><div class="buttons">${t.slice(1).map((q,i)=>btn('promise',q[0],null,i+1,'soft')).join('')}</div></div>`;
 }
 function assistant(){
   const a=state.active,line=Life.aside(state,frame.now);
   const greeting=Conversation.greeting(state,a);
   const openNote=greeting&&line===greeting&&Conversation.shown(state,0,a.chatOpening);
   const source=openNote&&(openNote.thread||openNote.sources.at(-1));
   return `<aside class="lifeSide scroll">
    <div class="lifePortrait"><div class="eyebrow">ASSISTANT　/　01</div><h2>阿米娅</h2><small>${a?Life.screen(a)||!state.prefs.mode||a.hush>a.elapsed?'在替你接通讯':'在你身旁值班':'留在助理席的纸条'}</small></div>
    <div class="lifeInset">${a?.datePlan?question(a):`<p>${esc(line)}</p>`}
    ${source&&Conversation.card(state,state.letters.find(m=>m.id===source))?`<div class="buttons">${actions(Conversation.shown(state,0,a.chatOpening))}</div>`:''}
    ${source?btn('read','接着跟她聊','message',source,'soft'):a?.datePlan?`<p>${esc(line)}</p>`:question(a)||(!a?btn('nav','去值班台','home','home','key'):btn('resumeLife','继续值班','play',0,'key'))}
    <div class="line">${btn('notebook','共同记忆','book',0,'pill')}${btn('direct','发消息','message',0,'pill')}</div>
    </div></aside>`;
 }
 function entry(a,v){
   const c=v.scene,arc=Life.arcs[c.arc],live=a===state.active&&!v.filed;
   const name=c.pair.map(i=>crew[i].name);
   const visit=live?Office.visit(state,frame.now):null;
   const label=c.choice||'挥挥手',reply=c.answer||visit?.answer||'';
   return `<article class="passage ${live?'ongoing':''}">
    <div class="lifeMeta"><time>${hhmm(c.time)}</time>　${c.radio?'转来留言':'值班室'}　·　第 ${a.id} 班
    ${arc?idbtn('shipThread',esc(arc[0])+'　'+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][c.step],c.arc,'arcTag'):''}</div>
    <h3>${esc(c.title)}</h3>
    ${c.lines?c.lines.map((line,i)=>`<div class="speech">${idbtn('profile',contactFace(c.pair[i])+esc(name[i]),c.pair[i])}<p>${esc(line)}</p></div>`).join(''):'<p>'+esc(c.body)+'</p>'}
    ${v.extra?'<small class="netLine">'+esc(v.extra)+'</small>':''}
    ${v.greeted?'<div class="replied">你 · '+esc(label)+(reply?'<p>'+esc(reply)+'</p>':'')+'</div>':live&&visit?.at===v.at?btn('shipGreet',label,'arrow',v.at,'soft'):''}
   </article>`;
 }
 function feed(){
   const list=[];
   for(const a of [state.active,...state.history]){
     if(!a)continue;
     for(const v of [...a.office||[]].reverse()){
       if(v.scene&&(filter<0||filter===v.scene.arc))list.push(entry(a,v));
       if(list.length>=45)break;
     }
     if(list.length>=45)break;
   }
   const back=filter<0?'':btn('shipThread','全部动态','back',-1,'key');
   const subs=state.life.threads.map(x=>idbtn('shipThread',esc(Life.arcs[x.arc][0])+' · '+(x.step===3&&x.last===state.active?.id?'下一班见':'待续'),x.arc,'pill')).join('');
   return `${back||subs&&'<div class="buttons trails">'+subs+'</div>'}
   ${list.join('')||'<div class="lifeEmpty"><h3>门口还很安静。</h3><p>'+(state.active?'值班时干员们路过办公室的闲谈会留在这里。':'值班开始后，干员在走廊交接的小事会记在这里，随时可以回来读。')+'</p>'+btn('shipView','看看谁在当班','users','people','soft')+'</div>'}`;
 }
 function firstMemory(){
   const personal=owner>=0,muted=personal&&state.muted.includes(owner);
   const name=personal?crew[owner].name:'干员';
   const go=link.localOnly?btn('nav','去值班台','home','home','soft'):muted?btn('profile','去档案恢复来信','users',owner,'soft'):
     personal?btn('direct','和'+name+'聊聊','message',owner,'soft'):btn('nav','找干员聊天','users','users','soft');
   return `<div class="firstMemory"><b>从一句话开始</b>
     <p>${link.localOnly?'体验页可以离线回信。自由聊天和记忆整理请使用 Mac 版。':'试着告诉对方「下次值班，一起去甲板看星星」。收到回复后，记下的约定就能在这里找到。'}</p>
     <div class="buttons">${go}${!link.host&&!link.localOnly?btn('apiSettings','连接接口','link',null,'pill'):''}</div>
     <small>${link.localOnly?'点击预设回复不会调用接口。':link.host?'每个人单独记录。模型可能漏记，回信后可以来核对。':'自由聊天需要自选接口。先写草稿也可以。'}</small></div>`;
 }
 function sharedNotes(){
   if(!Conversation.available(state))return '';
   const waiting=pendingPeople();
   const people=Life.staff.filter(i=>Conversation.notes(state,i).length||waiting.has(i));
   if(owner>=0&&!people.includes(owner)&&Life.staff.includes(owner))people.push(owner);
   const list=people.filter(i=>owner===-1||owner===i).flatMap(i=>Conversation.notes(state,i).map(n=>({i,n})))
      .sort((a,b)=>Number(b.n.kind==='约定')-Number(a.n.kind==='约定')||b.n.id-a.n.id);
   const isPlan=n=>['约定','完成','取消'].includes(n.kind);
   const count=list.filter(x=>isPlan(x.n)).length;
   const visible=list.filter(({n})=>!onlyPlans||isPlan(n));
   return `<div class="memoryBar line"><h3 class="noteCount">${list.length} 条记忆</h3>
    <select id="memoryOwner" aria-label="按联系人查看记忆"><option value="-1">全部 · ${people.length} 人</option>${people.map(i=>`<option value="${i}" ${owner===i?'selected':''}>${esc(crew[i].name)}</option>`).join('')}</select></div>
    <div class="line memoryFilter"><small>${onlyPlans?"包括已完成和取消的约定":"每个人只记得自己和你聊过的事。"}</small>${count||onlyPlans?btn('onlyPlans',onlyPlans?'显示全部':count+' 个约定','check',0,'pill '+(onlyPlans?'now':'')):''}</div>
    ${archive()}
    ${list.length?`<input type="search" id="noteFind" placeholder="查找人名、内容或约定" aria-label="查找记忆" value="${esc(needle)}"><small id="noResults" hidden>没找到，换个词试试。</small>`:firstMemory()}
    ${visible.map(({n,i})=>`<article data-note-id="${n.id}" class="passage savedChat ${n.kind==='约定'?'ongoing':''}">
    <div class="lifeMeta">${contactFace(i)}<b>${esc(crew[i].name)}</b><span class="arcTag">${esc(n.kind)}</span><time>${stamp(n.time)}</time></div>
    <p>${esc(n.summary)}</p>
    ${n.stage?`<small class="stage">${esc(Conversation.stageText(n))}　${esc(n.stage==='returned'?n.plot.later:n.stage==='done'?n.plot.end:n.stage==='doing'?n.plot.start:n.stage==='offer'?n.next:'')}</small>`:''}
    ${n.stage==='offer'&&!state.muted.includes(i)?`<div class="buttons">${actions(n)}</div>`:''}
    <div class="buttons">${removing===n.id?btn('forgetOne','确认忘掉',null,n.id,'soft')+btn('keepOne','取消',null,0,'key'):btn('read',n.thread?'查看进展':'回到原信','mail',n.thread||n.sources.at(-1),'key')+btn('forgetOne','忘掉这条',null,n.id,'key')}</div>
    ${removing===n.id?'<small>不再跨信提起。原信里的聊天仍保留。</small>':''}
    </article>`).join('')}
    `;
 }
 function memories(){
   if(state.prefs.privacy)return '<div class="lifeMemory"><h3>隐私模式已开启</h3><p>记忆和旧信整理已隐藏。</p>'+btn('nav','打开设置','sliders','prefs')+'</div>';
   const l=state.life;
   return `${sharedNotes()}<div class="lifeMemory"><h3>记忆设置</h3>
    <p>${l.enabled?'干员会各自记住约定、喜好和近况。阿米娅还会记住值班习惯。清空会同时忘掉这些事，保留原信。':'新记忆已关闭。原有手记、来信和干员关系仍保留。'}</p>
    ${Life.rhythm(l)?'<span class="eyebrow">常来值班　'+Life.rhythm(l)+'</span>':''}
    <div class="buttons">${btn('lifeForget',l.enabled?'清空并停止记忆':'从现在开始记住',null,0,'soft')}</div></div>
    ${l.notes.map(n=>{const t=Life.memory(n.key);return `<article class="passage"><div class="lifeMeta">第 ${n.id} 班 · ${n.key[0]==='q'?'一起约好':n.key[0]==='c'?'桌边说过':'值班记录'}</div><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p></article>`}).join('')||'<p class="lifeMemory">暂无值班手记。</p>'}`;
 }
 function roster(){
   const q=query.trim().toLowerCase();
   const list=Life.staff.map(i=>({i,...Life.spot(i,frame.now,state)})).filter(x=>(!only||x.on)&&[crew[x.i].name,crew[x.i].eng,x.room,x.doing,...crew[x.i].alias].join(' ').toLowerCase().includes(q)).sort((x,y)=>y.on-x.on);
   return `<small>${list.length} / ${Life.staff.length} 人　·　按本地时间轮班</small>${!list.length?'<div class="lifeEmpty"><p>没有找到符合条件的排班。</p>'+btn('clearRoster','显示全部排班',null,0,'soft')+'</div>':''}${list.map(x=>idbtn('profile',`<span class="lamp ${x.on?'lit':''}"></span><b>${contactFace(x.i)}${esc(crew[x.i].name)}</b><span>${esc(x.room)}</span><small>${esc(x.doing)}</small>${icon('next',14)}`,x.i,'lifeRow')).join('')}`;
 }
 function paint(){
   if(!underneath)return lifePage();
   const current=filterState();restore(underneath);
   try{return lifePage()}finally{restore(current)}
 }
 function lifePage(){
   return `<section class="lifePage"><div class="lifeMain">
    <div class="line"><div><div class="eyebrow">RHODES ISLAND　/　${Life.periods[Life.period(frame.now)]}</div><h2>舰内日常</h2></div><time>${hhmm(frame.now)}</time></div>
    <div class="buttons shipTabs">${[['news','走廊见闻'],['people','干员去向'],['memory','助理手记']].map(([key,title])=>btn('shipView',title,null,key,'pill '+(key===view?'now':''))).join('')}</div>
    ${view==='people'?`<div class="lifeFind line"><input id="lifeQuery" aria-label="查找干员或舱室" placeholder="干员、舱室或正在做的事" value="${esc(query)}">${btn('shipOn',only?'只看当班':'全部排班','users',0,'pill')}</div>`:''}
    <div class="scroll lifeBody" id="lifeList">${view==='news'?feed():view==='memory'?memories():roster()}</div>
    </div>${assistant()}</section>`;
 }
 function bind(root=page){
   if(removing){
     const button=root.querySelector('[data-do=forgetOne][data-v="'+removing+'"]');
     if(button){button.disabled=true;setTimeout(()=>{button.disabled=false},400)}
   }
   const select=root.querySelector('#memoryOwner'),field=root.querySelector('#noteFind');
   select?.addEventListener('change',e=>{
     archiveCheck='';owner=+e.target.value;onlyPlans=false;removing=0;needle='';
     if(root===layer)renderSheet(false);else render();
     root.querySelector('.sheetBody,#lifeList').scrollTop=0;
   });
   if(field){
     const filterNotes=()=>{
       let visible=0;
       root.querySelectorAll('.savedChat').forEach(el=>{
         const text=[...el.querySelectorAll('.lifeMeta b,.arcTag,p,.stage')].map(x=>x.textContent).join(' ');
         el.hidden=!text.toLowerCase().includes(needle.trim().toLowerCase());
         if(!el.hidden)visible++;
       });
       const count=root.querySelectorAll('.savedChat').length;
       const tally=root.querySelector('.noteCount');
       tally.textContent=(needle.trim()?visible+' / '+count:count)+(onlyPlans?' 条约定':' 条记忆');
       const empty=root.querySelector('#noResults');
       empty.hidden=!!visible;
       empty.textContent=needle.trim()?'没找到，换个词试试。':'暂无约定，点「显示全部」返回。';
     };
     field.oninput=()=>{needle=field.value;filterNotes()};filterNotes();
   }
   if(root===layer)return;
   $('lifeQuery')?.addEventListener('input',e=>{query=e.target.value;$('lifeList').innerHTML=roster();$('lifeList').scrollTop=0});
 }
 function matchesOwner(node){
   return node?.closest('.sheetBody,#lifeList')?.querySelector('#memoryOwner')?.value===String(owner);
 }
 function act(type,value,node){
   switch(type){
    case 'clearRoster':only=false;query='';$('lifeQuery').value='';break;
    case 'read':{
      const card=node?.closest('.savedChat');
      if(!card)return false;
      const note=Object.values(state.dialogue.by).flat().find(n=>n.id===+card.dataset.noteId);
      if(!note)return;
      openMessage(+value,!note.thread&&note.sourceMail===+value?note.sourceTurn:0);
      return;
    }
    case 'onlyPlans':onlyPlans=!onlyPlans;break;
    case 'notebook':underneath=filterState();underneath.archiveCheck='';archiveCheck='';onlyPlans=false;owner=+value;removing=0;needle='';openSheet('notebook');return;
    case 'manageBook':closeSheet();view='memory';change('life');$('lifeList').scrollTop=$('lifeList').querySelector('.lifeMemory').offsetTop;return;
    case 'sortHistory':
      if(link.busy||!link.host||!Conversation.available(state)||+value!==owner||!matchesOwner(node))return;
      archiveCheck=scope();break;
    case 'cancelArchive':archiveCheck='';break;
    case 'approveArchive':{
      const ok=!link.busy&&!link.sorting&&link.host&&Conversation.available(state)&&archiveCheck===scope()&&+value===owner&&matchesOwner(node);
      archiveCheck='';
      if(modal==='notebook')renderSheet(false);else render();
      if(ok)post('apiArchive',{id:owner,confirm:true,host:link.host,model:link.model});
      else toast('范围或连接已变化，请重新核对。');
      return;
    }
    case 'stopHistory':post('stopArchive');return;
    case 'planNow':{
      const id=+node.dataset.mail;
      if(pending){toast('等这条回信送到再决定吧。');return}
      send('followPlan',id,value,{note:+node.dataset.note});
      if(activePage==='mail'&&!modal)$('paperBody')?.scrollTo(0,99999);
      return;
    }
    case 'shipView':archiveCheck='';onlyPlans=false;view=value;owner=-1;needle='';filter=-1;removing=0;if(value==='people'){tag='onduty';jobFilter=-1;search='';change('users');return}break;
    case 'keepOne':removing=0;break;
    case 'forgetOne':
      if(removing!==+value){removing=+value;break}
      removing=0;send('forgetChat',+value);return;
    case 'shipOn':only=!only;break;
    case 'shipThread':filter=+value;break;
    case 'lifeCancel':closeSheet();return;
    case 'lifeForget':if(!state.prefs.privacy){if(state.life.enabled)openSheet('eraseBook');else send('forgetLife',0,false)}return;
    case 'eraseAllNotes':if(modal==='eraseBook'&&Conversation.available(state)&&node.disabled===false){closeSheet();send('forgetLife',0,true)}return;
    case 'resumeLife':send('toggle');return;
    case 'promise':if(state.active)send('promise',state.active.id,+value);return;
    case 'shipGreet':if(state.active)send('greet',+value,0,{shift:state.active.id});return;
    default:return false;
   }
   if(modal==='notebook')renderSheet(false);else render();
   if(type==='sortHistory'){
     const area=(modal?layer:page).querySelector('.archiveApprove');
     area?.scrollIntoView({block:'nearest'});(modal?layer:page).querySelector('[data-do=cancelArchive]')?.focus({preventScroll:true});
   }
 }
 function corridor(){
   return `<div class="line corridorHead"><div><div class="eyebrow">RHODES ISLAND　/　${Life.periods[Life.period(frame.now)]}</div><h2>走廊见闻</h2></div><time>${hhmm(frame.now)}</time></div>
    <div class="lifeBody" id="lifeList">${feed()}</div>`;
 }
 return {paint,corridor,closeBook,act,bind,question,sheet,actions};
})();
