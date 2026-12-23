'use strict';
const lines=(label,c)=>`<div class="line caption"><b>${esc(label)}</b>${c||''}</div>`;
const empty=(symbol,title,detail)=>`<div class="blank">${icon(symbol,32)}<h3>${esc(title)}</h3><p>${esc(detail)}</p></div>`;
const tagMark=(t,extra='')=>`<span class="tag ${extra}">${esc(t)}</span>`;
const field=(i,title,value,hint,attrs='')=>`<label class="entry">${esc(title)}<span class="field"><input id="${i}" value="${esc(value)}" placeholder="${esc(hint)}" aria-label="${esc(title)}" autocapitalize="none" autocomplete="off" spellcheck="false" ${attrs}></span></label>`;
const pair=(label,value)=>`<div class="pair"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
const listButton=(action,label,desc,symbol,value,is=false)=>idbtn(action,`${icon(symbol,20)}<span class="flexible"><b>${esc(label)}</b>${desc?'<small>'+esc(desc)+'</small>':''}</span>${icon(is?'check':'next',16)}`,value,'listButton '+(is?'chosen':''),'aria-pressed="'+is+'"');
const aNumber=number=>String(number).padStart(2,'0');
const sender=(m)=>m?crew[m.who].name:'阿米娅';
function peerLetters(who){return state.letters.filter(x=>x.who===who&&!x.custom?.review).reverse()}
function primaryMail(who){const list=state.letters.filter(x=>x.who===who);return list.find(x=>!x.custom?.review)||list[0]||null}
function peerUnread(who){return state.letters.some(x=>x.who===who&&!x.read)}
function peerKept(who){return state.letters.some(x=>x.who===who&&state.keep.includes(x.id))}
function choiceList(){
  const a=state.active;
  const index=a?a.scenario:Desk.taskStory(jobs[taskDraft],state.turns[taskDraft]||0);
  const sc=stories[index],route=a?a.route:state.prefs.task===taskDraft?state.plan.route:0;
  return `<div class="jobChoices">${!a?`<div class="jobGrid">${jobs.map((job,i)=>idbtn('pickTask',icon('job'+i,23)+'<span>'+job+'</span>'+(i===taskDraft?icon('check',13,'tick'):' '),i,'jobChoice '+(i===taskDraft?'chosen':''),'aria-pressed="'+(i===taskDraft)+'"')).join('')}</div>`:''}
   <div class="jobDetail"><div class="eyebrow">${sc.place}</div><h3>${esc(sc.title)}</h3><p>${esc(sc.desc)}</p>
    ${a?.dispatched?`<div class="messageBlock"><b>${esc(sc.options[route].choice)}</b><p>${esc(a.returned?sc.options[route].end:sc.options[route].progress)}</p></div>`:`<div class="choices">${sc.options.map((choice,i)=>listButton('route',choice.choice,i===0?'忙时默认安排':'另一种安排','job'+taskDraft,i,route===i)).join('')}</div>`}
    </div>${!a?`<small>选中一种安排即保存。开始值班后，第一条进展出现前还能调整。</small>`:''}</div>`;
}
function sheetContents(key) {
  const s=state,a=s.active,p=s.prefs;
  switch(key){
    case 'bond':return RelationshipView.sheet();
    case 'notebook':return ShipView.sheet();
    case 'eraseBook':{
      if(!Conversation.available(s))return null;
      const total=Life.staff.reduce((n,i)=>n+Conversation.notes(s,i).length,0);
      return ['清空所有人的记忆？',`<p>将清空所有干员的 ${total} 条共同记忆和 ${s.life.notes.length} 条助理手记，停止记录新记忆。即使选了单个联系人，也会清空所有人。</p>
        <p>原信、聊天记录和关系保留。重新开启记忆无法撤销这次清空。</p>
        <div class="buttons">${btn('lifeCancel','取消')}${btn('eraseAllNotes','清空并停止记忆',null,0,'soft dangerErase')}</div>`];
    }
    case 'changes':return Binder.keepsakes();
    case 'binder':return Binder.sheet();
    case 'jobs':return [a?jobs[a.task]:'本班事务',choiceList(),'wideSheet'];
    case 'timeInput':case 'untilInput':return Planner.sheet(key==='untilInput');
    case 'quietSheet':return ['来信提醒',`<div class="choices">${quietLabel.map((l,i)=>listButton('setMode',l,['全部存入通讯，桌角不弹文字。','首尾安静，两次提醒至少隔 30 分钟。','两次至少隔 15 分钟，一班最多五次。'][i],quietIcon[i],i,p.mode===i)).join('')}</div>
       ${a?listButton('hush',a.hush>a.elapsed?'恢复原来的提醒':'这班不再冒泡','信照常收，直到这次交班。',a.hush>a.elapsed?'bell':'quiet'):''}
       <small>开班前 8 分钟和最后 5 分钟不打扰。两次提示都没看，余下时间自动安静。选择后即时生效，下一班也会沿用。</small>`];
    case 'endAsk':return ['现在交班吗？',`<p>已专注 ${spanTime(a?.elapsed)}。剩下的事务交给同事，时长和来信都会保留。</p><div class="footerline">${btn('dismiss','继续值班',null,null,'soft')}${btn('endNow','现在交班','check',null,'action small')}</div>`];
    case 'work':return ['工作清单',taskPanel(),'workSheet'];
    case 'echo':return ['上一班留下的纸条',`<div class="paperSlip">${esc(a?.echo||s.reminder)}</div>${btn('nav','翻开手记','note','note','key')}`];
    case 'log':{
      const seq=a||s.history[0];
      return seq?['舰内进展',routes(seq),'wideSheet routeSheet']:null;
    }
    case 'talk':return ['阿米娅 · 办公室',talkPanel(),'talkSheet'];
    case 'souvenir':return souvenir();
    case 'note':{
      const log=s.history.find(b=>b.id===logId);
      if(!log)return null;
      return ['留给下班后的自己',`<textarea id="noteText" class="writing" rows="4" maxlength="200" placeholder="下次想接着做什么？只写在本机。" autofocus>${esc(noteDrafts.get(log.id)?.text??log.note)}</textarea>
        ${log===s.history[0]?`<label class="row"><input type="checkbox" id="carryNote" ${(noteDrafts.get(log.id)?.carry??(s.sticky&&s.sticky===log.note))?'checked':''}>下一班提醒我</label>`:''}
        <div class="line"><small>退出应用前保留草稿 · ⌘ ↵ 保存</small>${btn('saveNote','保存手记','check',logId,'action small')}</div>`];
    }
    case 'confirmRemove':if(!s.work.find(w=>w.id===picked))return null;return ['从清单移除？',`<p>${esc(s.work.find(w=>w.id===picked)?.text)}</p><small>完成过的班次仍会保留当时的工作标题。</small><div class="footerline">${btn('dismiss','取消')}${btn('removeYes','移除这一项','close',picked)}</div>`];
    case 'lightbox':if(!viewingImage||s.prefs.privacy)return null;return ['查看图片',`<div class="lightboxWrap"><img src="prts-media://img/${esc(viewingImage)}" alt="原图预览"></div><div class="footerline">${btn('saveImage','保存图片','download',viewingImage,'soft')}${btn('copyImage','复制图片','copy',viewingImage,'pill')}${btn('dismiss','关闭',null,null,'key')}</div>`,'lightboxSheet'];
    case 'help':return ['桌角使用说明',guide(),'wideSheet'];
    case 'clearOnline':{
      const mail=picked?s.letters.find(m=>m.id===picked):null;
      if(picked&&!mail)return null;
      const {turns,notes,plans}=Conversation.impact(s,mail);
      return [picked?'清除这段续聊？':'清除所有人的续聊？',`<p>将删除${picked?(s.prefs.privacy?'这位干员的对话':esc(sender(mail))+'的全部对话'):'所有干员'}的 ${turns} 轮续聊和 ${notes} 条相关记忆，其中包括 ${plans} 条约定。${picked?'':'舰内自动续写的对话也会清除。'}</p>
        <p>原信、好感和关系保留。删除只影响本机，无法撤销。</p>
        <div class="footerline">${btn('dismiss','取消')}${btn('clearYes','确认清除','trash',picked,'soft dangerErase')}</div>`];
    }
    case 'forgetKey':return ['移除连接信息？',`<p>删除本应用保存的接口地址、模型及对应钥匙串条目。保留已收到的信。</p><div class="footerline">${btn('dismiss','取消')}${btn('forgetYes','移除连接','close')}</div>`];
  }
  return objectSheet(key);
}
function taskPanel(){
  const a=state.active,items=state.work.slice().sort((x,y)=>Number(x.done)-Number(y.done)||y.id-x.id);
  const render=w=>{
    const chosen=(a?a.work:state.plan.work)===w.id;
    if(editor===w.id)return `<div class="line"><div class="field"><input id="editWork" value="${esc(w.text)}" maxlength="64" aria-label="更改工作标题" autofocus></div>${btn('editOK','保存','check')}${round('editCancel','close','取消编辑')}</div>`;
    return `<div class="line oneTask ${chosen?'chosen':''}">
       ${round('checkWork',w.done?'check':'circle',w.done?'重新打开':'完成',w.id,w.done?'now':'')}
       <div class="flexible"><b class="${w.done?'strike':''}">${esc(w.text)}</b><small>${spanTime(w.seconds)}${chosen?' · 本班':''}</small></div>
       ${!a&&!w.done?btn('chooseWork',chosen?'移出本班':'放到本班',null,chosen?0:w.id,'key'):''}
       ${round('editTask','edit','更改标题',w.id)}
       ${a?.work!==w.id?round('removeAsk','close','移除这一项',w.id):''}</div>`;
  };
  return `<div class="line"><div class="field">${icon('edit',16)}<input id="workEntry" placeholder="下一件事，仅本机保存" aria-label="添加工作" maxlength="64" value="${esc(workDraft)}"></div>${btn('addWork','添加','plus',undefined,'action small')}</div>
   <small>${a?'进行中的班次记录一项工作。其他事项留给下一班。':'添加后自动选中。也可以只计时，不选工作。'}</small>
   <div class="taskRows">${items.map(render).join('')||empty('list','还没有写下工作','在上方写下第一件事，按回车保存。')}</div>`;
}
function timeline(a,entries=a.timeline,newest=false){
  return `<div class="line timeHead">${tagMark('第 '+a.id+' 班')}<small>${stamp(a.started)} · ${hhmm(a.started)}${a.ended?' – '+hhmm(a.ended):' 开始'}</small></div>
   <div class="logRows">${entries.map((t,i)=>`<section class="logLine auxLine"><time>+${timer(Math.floor(t.at))}</time><div><b>${esc(t.title)}</b>${t.kind==='duo'?'<span class="logBadge">两人同场</span>':t.kind==='ambient'?'<span class="logBadge">舱内</span>':''}<p>${esc(t.text)}</p>${t.mail?btn('read','查看来信','mail',t.mail,'key'):''}</div></section>`).join('')||empty('signal','还没有新消息','先做手边的事。这里会自动记录后续。')}</div>`;
}
const offDutyTalk=[
    ["刚才谁来过？", "德克萨斯来还车钥匙。她敲了两下门，我以为是您，就照老样子敲了两下回去。", "阿米娅忍不住笑了。「我们俩隔着门，谁也没想起来说声请进。」"],
    ["今天还剩多少工作？", "我只剩这摞报表了。厚是厚，后半本全是附件。", "她翻到夹着书签的那页。「您看，还有三张就能下班。」"],
    ["窗边的花开了吗？", "开了！我早上浇水才看见，花一直朝着窗外。", "阿米娅转了转花盆，一朵白花从叶子后面露出来。"],
    ["我想听你说说话", "今天有只鸟一直在窗外敲玻璃。我还以为它想进来，就开了窗。", "「结果它叼走了我晾在窗台上的鞋带。博士，您说它是不是在附近搭窝呀？」"],
    ["我先歇一会儿", "那我把门带上。等您休息好了再喊我。", "她把门口的牌子翻到「请勿打扰」那一面，轻轻关上门。"]
  ];
function talkPanel(){
  const a=state.active,ls=a?Assistant.checkins:offDutyTalk,used=a?a.aside:localTalk;
  const last=a?(DeskNotes.latest(a)||ls[used.at(-1)]):ls[used.at(-1)];
  const line=last?last[1]:a?Assistant.onDuty(a,state.prefs.tone,state):Assistant.greet(state.prefs,state.next-1,frame.now).note;
  const buttons=ls.map((x,i)=>!used.includes(i)?btn('care',x[0],null,i,'soft'):null).filter(Boolean);
  return `<div class="talkLine"><span id="talkClock" class="eyebrow">${a?'值班中 · '+timer(frame.left):'桌边短笺'}</span>${last?'<small>你说 · '+esc(last[0])+'</small>':''}<p>“${esc(line)}”</p>${last?'<small>'+esc(last[2])+'</small>':''}</div>
    ${ShipView.question(a)}<div class="buttons">${buttons.slice(0,4).join('')||'<span class="label">她靠着椅背坐下。两个人安静地待了一会儿。</span>'}</div>
    <div class="line bottomEdge">${btn('dismiss',a?'接着工作':'回到桌边','back',null,'key')}${a?btn('openDoor',Desk.currentMail(state)?'读当前来信':'看看有没有人来','mail',undefined,'pill'):btn('nav','去通讯室','mail','mail','pill')}</div>`;
}
let localTalk=[];
function guide(){
  return `<div class="guide">
    ${[['桌角入口','点时间暂停或继续，点胶囊主体打开值班台，点信封看当前来信（无信时直进通讯），点坐桌阿米娅直接找她聊天，点右侧 » 可收成小挂件。'],
      ['把它挪到合适的位置','按住桌角终端拖动，靠近边缘松手会吸附。右键或菜单栏的菱形可隐藏、恢复、切换鼠标穿透、开关坐桌阿米娅或复位。'],
      ['开始专注','选好时长和本班事务，写一句本班目标（选填），点「开始值班」。工作清单和手记只保存在本机。'],
      ['两类弹窗互不叠加','桌面最多只同时出现一类弹窗：来信弹窗（8 秒轻提示，点击原地展开快回）、走廊来访（暖金气泡，有来信弹窗时自动避让）。'],
      ['私聊与共同记忆','在干员档案或通讯里给干员发消息。连接自选接口后即可自由聊，偏好和约定会自动记在对应的记忆本里。'],
      ['交接与休息','合盖休眠和退出都会暂停，下次打开手动继续。交班后可以休息或写一句手记，不会自动开始下一班。'],
      ['键盘','⌘1–4 切换四栏，⌘5 打开全部记忆，⌘, 打开设置，⌘F 搜索，Esc 退出一层，⌘W 收回桌角。']].map(([name,text])=>`<section><b>${name}</b><p>${text}</p></section>`).join('')}
   </div>`;
}
function mailPane(m){
  if(Folio.visibleMail())return m?readLetter(m):assistantMail();
  if(subList&&!state.keep.length){
    return `<section class="mailPrompt" role="status">${icon('book',28)}<h3>还没有收藏的对话</h3>
      <p>打开任意对话，点右上角的书签就能留在这里。</p>
      <div class="buttons">${btn('resetMail','返回全部通讯',null,0,'soft')}</div></section>`;
  }
  const found=Folio.hasMail();
  return `<section class="mailPrompt" role="status">${icon('search',28)}<h3>${found?'想打开哪段对话？':'这里还没有匹配的对话'}</h3>
    <p>${found?'点左侧的名字，或在搜索框按回车打开第一条。':'换个关键词，或者到干员档案里找人。'}</p>
    <div class="buttons">${btn('resetMail','返回全部通讯',null,0,'soft')}${btn('nav','找干员','users','users','pill')}</div></section>`;
}
function mailbox(){
  const m=query(),contacts=new Set(state.letters.map(x=>x.who)).size;
  return `<div class="splitPane inbox">
    <aside class="glass column">
      <div class="line"><h2>通讯</h2><div class="gap">${frame.unread?btn('readAll','全部已读','check',null,'key'):'<small>'+contacts+' 位</small>'}${round('notebook','book','查看全部记忆',-1)}</div></div>
      ${segments(['全部','已收藏'],subList,'subList')}
      ${Folio.render('mail')}
      ${state.active?btn('openDoor',Desk.currentMail(state)?'读当前来信':'主动收一封信','mail',undefined,'soft'):btn('nav','找干员聊天','users','users','soft')}
    </aside>
    <section class="glass readingPane">
      ${mailPane(m)}
    </section>
  </div>`;
}
function assistantMail(){
  const openNote=Conversation.greeting(state,state.active)&&Conversation.shown(state,0,state.active.chatOpening);
  const message=openNote&&(openNote.thread||openNote.sources.at(-1));
  const line=state.active?Assistant.onDuty(state.active,state.prefs.tone,state):Assistant.greet(state.prefs,state.next-1,frame.now).note;
  return `<div class="line paperHeader">${contactFace(0)}<div class="flexible"><span class="eyebrow">AMIYA</span><h2>阿米娅</h2></div>${btn('profile','干员档案','users',0,'pill')}</div>
   <div class="scroll letterBody" id="paperBody" aria-live="polite"><div class="paperSlip">
     <small>博士亲启</small><p>${esc(line)}</p>
          <p>您先忙。来信我收着，想说话就来找我。</p>
     <div class="signed">${signature}</div>
   </div>${state.reminder?`<p class="arrival">${esc(state.reminder)}</p>`:''}</div>
   <div class="buttons response">${message?btn('read','接着跟她聊','message',message,'action small'):btn('direct','发消息','message',0,'action small')}${btn('nav','看看其他干员','users','users')}</div>`;
}
function readLetter(m) {
  const chain=m.custom?.review?[m]:peerLetters(m.who);
  const actionMail=chain.slice().reverse().find(x=>Conversation.card(state,x)||(!x.branch&&x.shift===state.active?.id)||(x.branch==='ask'&&x.shift===state.active?.id)||(x.branch==='away'&&!x.late&&!x.custom?.review))||m;
  const {c,src,e}=Desk.textOf(actionMail,state);
  const activeShift=actionMail.shift===state.active?.id;
  const canAsk=!!e&&activeShift&&(!actionMail.branch||actionMail.branch==='ask');
  const kept=peerKept(m.who);
  const attr='data-mail="'+actionMail.id+'"';
  const letterChoices=[
    !actionMail.branch&&activeShift?idbtn('respond',esc(src.act),'joined','soft answer',attr):'',
    canAsk?idbtn('respond',esc(actionMail.branch?e.further:e.ask),actionMail.branch?'further':'ask','soft answer',attr):'',
    actionMail.branch==='away'&&!actionMail.late&&!src.review?idbtn('respond','我看到留言了，辛苦了。','late','soft answer',attr):''
  ].join('');
  return Chat.pane(m,{c,src:Desk.textOf(m,state).src,chain,actionMail,kept,letterChoices});
}

function matches(){
  const q=search.trim().toLowerCase();
  return crew.map((c,i)=>i).filter(i=>{
    const c=crew[i],spot=c.chapter?null:Life.spot(i,frame.now,state);
    if(jobFilter>=0&&c.task!==jobs[jobFilter])return false;
    if(tag==='onduty'&&(!spot||!spot.on)||tag==='bond'&&c.chapter||tag==='fave'&&!state.stars.includes(i)||tag==='archive'&&!c.chapter||tag==='recent'&&!state.seen[i]||tag==='mute'&&!state.muted.includes(i)||tag==='six'&&c.star!==6)return false;
    return !q||[c.name,c.eng,c.code,c.job,c.task,c.bio,c.voice,spot?.room||'',spot?.doing||'',...c.alias].join(' ').toLowerCase().includes(q);
  }).sort((a,b)=>tag==='bond'?Number(Affection.isPartner(state,b))-Number(Affection.isPartner(state,a))||Affection.points(state,b)-Affection.points(state,a)||a-b:tag==='recent'?(state.seen[b]-state.seen[a]||a-b):(+state.stars.includes(b)- +state.stars.includes(a)||a-b));
}
function peopleList(){
  const ids=matches();
  return ids.map(i=>{
    const c=crew[i],spot=c.chapter?null:Life.spot(i,frame.now,state);
    const sub=tag==='bond'&&!c.chapter&&!state.prefs.privacy?'好感 '+Affection.points(state,i):tag==='onduty'&&spot?spot.room+' · '+spot.doing:c.job+' · '+c.star+' 星'+(spot?.on?' · '+spot.room:'');
    return idbtn('choosePerson',`${contactFace(i)}<div class="flexible ell"><b>${esc(c.name)}</b><small>${esc(sub)}${state.prefs.privacy||c.chapter?'':Affection.isPartner(state,i)?' · 恋人':Affection.offered(state,i)?' · 待回应':''}</small></div>${state.queue===i?tagMark('下封'):state.stars.includes(i)?icon('star',15,'filled'):c.chapter?icon('archive',15):''}`,i,'personRow '+(person===i?'activeRow':''))
  }).join('')||empty('search','没有匹配的干员','试试其他代号或取消筛选。');
}
function filterList(id,label,options,value){
  return `<label class="selectWrap"><select id="${id}" aria-label="${label}">${options.map(([k,v])=>`<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(v)}</option>`).join('')}</select>${icon('down',14)}</label>`;
}
function noProfile(){
  return empty('search','没有符合筛选的档案','换一个关键词，或者回到全部干员。')+btn('resetPeople','显示全部干员',null,0,'pill');
}
function contacts(){
  if(state.prefs.privacy&&tag==='bond')tag='all';
  const ids=matches();
  if(ids.length&&!ids.includes(person))person=ids[0];
  return `<div class="splitPane crew">
    <aside class="glass column">
      <div class="line"><h2>干员</h2><small class="num" id="count">${ids.length} / ${crew.length}</small></div>
      <div class="field">${icon('search',17)}<input type="search" id="crewQuery" value="${esc(search)}" aria-label="搜索代号、异格、舱室" placeholder="代号、异格或舱室"></div>
      <div class="filters">${filterList('tag','按档案筛选',[['all','全部干员'],['onduty','此刻当班'],...(state.prefs.privacy?[]:[['bond','按好感度']]),['fave','常联系'],['recent','有来信'],['six','六星'],['archive','独立档案'],['mute','已静音']],tag)}
      ${filterList('jobFilter','按事务筛选',[[-1,'全部事务'],...jobs.map((t,i)=>[i,t])],jobFilter)}</div>
      <div id="peopleList" class="listBox scroll">${peopleList()}</div>
    </aside>
    <section class="glass scroll profile" id="profile">${ids.length?bio(person):noProfile()}</section>
  </div>`;
}
function bio(i) {
  const c=crew[i],appendix=c.chapter&&extras[c.name],fav=state.stars.includes(i),muted=state.muted.includes(i),queued=state.queue===i,letters=state.letters.filter(m=>m.who===i),spot=c.chapter?null:Life.spot(i,frame.now,state);
  return `<div class="heroId ${i===0?'am':''}">${contactFace(i,'dossierFace')}
      <div class="eyebrow">${esc(c.code)}　/　${esc(c.job)}　·　${c.star} 星</div>
      <h2>${esc(c.name)}</h2>
      <span class="latin">${esc(c.eng||'')}</span>
      <div class="tags">${tagMark(c.task)}${c.chapter?tagMark(c.chapter):tagMark('共 '+letters.filter(m=>!m.custom?.direct&&!m.custom?.review).length+' 封来信')}${c.stage?tagMark(c.stage+' 时期'):''}${state.life.bonds[i]?.kept?tagMark('留念「'+Life.tokens[Life.task[i]]+'」'):''}${state.buddy===i?tagMark('当班搭档'):''}</div>
    </div>
    <div class="bioText">${RelationshipView.summary(i)}
      ${spot?`<div class="whereLine"><span class="lamp ${spot.on?'lit':''}"></span><span>${esc(spot.room)} · ${esc(spot.doing)}</span></div>`:''}
      ${!c.chapter?`<div class="buttons contactActions">
        ${!muted&&!link.localOnly?btn('direct',letters.some(m=>!m.custom?.review&&(!m.custom?.direct||m.online.length))?'继续聊天':'发消息','message',i,'action small'):''}
        ${muted?'':btn('invite',queued?'取消下封约定':i!==0&&!Desk.pendingNews(state,i)?'回看旧信':'约下一封','mail',i,'soft')}
        ${btn('notebook','共同记忆','book',i,'pill')}
      </div>`:''}
      <p>${esc(c.bio)}。${c.alias.length?'同一身份还包括'+esc(c.alias.join('、'))+'。':''}</p>
      <div class="buttons">
       ${btn('star',fav?'已常联系':'常联系','star',i,'soft '+(fav?'now filled':''))}
       ${c.chapter?'':btn('mute',muted?'恢复来信':'暂不来信',muted?'bell':'quiet',i,'soft '+(muted?'now':''))}
       ${state.buddy===i?btn('buddy','取消搭档','users',i,'soft now'):''}
      </div>
      ${state.queue>=0&&!queued&&!c.chapter&&!muted?`<small>下封已约 ${esc(crew[state.queue].name)}，改约会替换这次安排。</small>`:''}
      ${c.chapter?`<div class="messageBlock">本页单独收录，不自动进入当班时间线。</div>`:''}
      <details ${i===0&&!letters.length?'open':''}><summary>${icon('message',16)} ${c.chapter?'查看独立片段':'来信摘录'}<small>同人短篇</small></summary>
         <div class="excerpt"><p>${esc(c.intro)}</p><strong>「${esc(c.voice)}」</strong>
         <details><summary>翻到下文</summary><p>${esc(c.act)}。${esc(c.joined)}</p><p>如果那时正忙，${esc(c.away)}</p></details></div>
      </details>
      ${appendix?`<details class="fragment"><summary>${icon('book',16)} 卷末附页<small>${esc(c.chapter)}</small></summary>
         <div class="excerpt"><p>${esc(appendix.ask)}</p><strong>「${esc(appendix.reply)}」</strong><p>${esc(appendix.further)}。${esc(appendix.last)}</p>
         <div class="written">${esc(appendix.back)}</div></div></details>`:''}
      ${letters.length?(()=>{const p=primaryMail(i)||letters[0],tx=Desk.textOf(p,state);return lines('我们的来往','<small>'+letters.length+' 段 · 已合并</small>')+idbtn('read',`<small>${stamp(p.stamp)}</small><span class="ell">${esc(tx.thread.at(-1)?.[1]||tx.src.voice||'私聊')}</span>${icon('next',15)}`,p.id,'flatRow')})():''}
      <small class="source">资料参照 PRTS Wiki · 人设概括及来信均为非官方同人文字。</small>
    </div>`;
}
function updateList(preserveScroll=false){
  const list=$('peopleList'),ids=matches();if(!list)return;
  const saved=preserveScroll?list.scrollTop:0;
  if(!ids.includes(person)&&ids.length){person=ids[0];$('profile').innerHTML=bio(person);$('profile').scrollTo(0,0)}
  list.innerHTML=peopleList();list.scrollTop=saved;$('count').textContent=ids.length+' / '+crew.length;
  if(!ids.length)$('profile').innerHTML=noProfile();
  else if(!$('profile').querySelector('.heroId'))$('profile').innerHTML=bio(person);
  else if(preserveScroll){
    const spot=!crew[person].chapter&&Life.spot(person,frame.now,state),row=$('profile').querySelector('.whereLine');
    if(spot&&row){row.querySelector('.lamp').classList.toggle('lit',!!spot.on);row.querySelector('span:last-child').textContent=spot.room+' · '+spot.doing}
  }
}
function bindList(){
  $('tag').onchange=event=>{tag=event.target.value;updateList()};
  $('jobFilter').onchange=event=>{jobFilter=+event.target.value;updateList()};
}
function focusGraph() {
  const calendar=[];
  for(let i=6;i>=0;i--){const d=new Date(frame.now);d.setDate(d.getDate()-i);
    const ds=Desk.day(d),seconds=state.stats[ds]||0;calendar.push({label:'日一二三四五六'[d.getDay()],ds,seconds})}
  const max=Math.max(60,...calendar.map(r=>r.seconds));
  return `<div class="graph">
    <div class="line"><span class="label">近七天</span><small>${spanTime(calendar.reduce((x,u)=>x+u.seconds,0))}</small></div>
    <div class="week">${calendar.map(({label,ds,seconds},i)=>`<div class="barSet ${i===6?'today':''}" title="${ds} · ${spanTime(seconds)}"><i style="height:${Math.max(2,seconds/max*44)}px"></i><small>${i===6?'今':label}</small></div>`).join('')}</div></div>`;
}
const milestones=[[25,'桌边可以摆放一件纪念物'],[90,'办公室添了第二把椅子'],[180,'短波通信接通'],[360,'桌边能放第二件纪念物'],[720,'值班手记可以装订成册']];
function journal(){
  const s=state,b=s.history.find(r=>r.id===logId)||s.history[0];
  if(b)logId=b.id;
  const right=noteTab===1?ShipView.corridor():(b?`<div class="line"><div class="eyebrow">第 ${aNumber(b.id)} 班　/　${jobs[b.task]}</div>${btn('note',b.note?'编辑手记':'写两句','edit',b.id,'pill')}</div>
      <h2>${esc(b.label||stories[b.scenario].title)}</h2>
      ${b.note?'<div class="written">'+esc(b.note)+'</div>':''}
      <div class="messageBlock"><div class="line"><b>${esc(b.kept)}</b>${btn('souvenir','打开看看','archive',b.id,'pill')}</div><p>${esc(b.result)}</p></div>
      ${s.letters.some(m=>m.shift===b.id&&!m.custom?.direct)?`<div class="buttons shiftLetters">${[...new Map(s.letters.filter(m=>m.shift===b.id&&!m.custom?.direct).reverse().map(m=>[m.who,m])).values()].map(m=>btn('read',crew[m.who].name,'mail',m.id,'pill')).join('')}</div>`:''}
      ${timeline(b)}`:`<div class="logStart"><div class="eyebrow">FOCUS JOURNAL</div><h2>留一页给今天。</h2><p>本机记录专注时长、工作清单和舰上的小事。交班以后，在这里写一行，下次从那里接着做。</p>${btn('nav','去值班台','home','home','action small')}</div>`);
  return `<div class="splitPane logs">
    <aside class="glass column">
      <div class="line"><h2>手记</h2>${round('export','download','导出专注记录到本地')}</div>
      <div class="totals"><small>累计专注</small><strong id="nowSpent">${spanTime(s.total)}</strong>${focusGraph()}</div>
      ${segments(['交班记录','走廊见闻'],noteTab,'noteTab')}
      ${noteTab===0?Folio.render('log'):`<div class="corridorSide"><p>值班期间在办公室门口听见的片刻交谈，会按时间收在右侧。</p>${s.active?ShipView.question(s.active):''}</div>`}
      ${btn('work','工作清单','list')}
    </aside>
    <section class="glass scroll logPaper" id="logPaper">${right}</section>
  </div>`;
}
function bindLogs(){}
function souvenir(){
  const b=state.history.find(x=>x.id===logId);if(!b)return null;
  const chop=b.task===0;
  return [b.kept,`<div class="souvenir">
    <div class="ticketHost">
      ${chop?`<div class="sticks"><i></i><i></i></div>`:`<div class="indexPaper"></div>`}
      <button id="pull" type="button" aria-label="拉出纸签" aria-expanded="false">
       <span class="ticketNo">${chop&&b.kept==='取餐号 06'?'06':aNumber(b.id)}</span>
       <span>${esc(b.kept)}</span><span>${stamp(b.started)}　${hhmm(b.ended)}</span>
       <i class="perforation"></i><span>${chop?'食堂留存':'值班留存'}</span>
      </button>
      <div class="packet"><div>${icon('job'+b.task,22)}<span>${jobs[b.task]}</span></div></div>
    </div>
    <small>点纸签或向右拉，翻看它的来历。</small>
    <p id="ticketStory">${esc(b.result)}</p>
    <p id="ticketBack" hidden>${esc(recordNote(b))}</p>
  </div><div class="line">${btn('gotoLog','回看这次交班','note',b.id,'key')}${btn('dismiss','收好','check',null,'soft')}</div>`,'wideSheet'];
}
function bindSheet(){
  Planner.bind();Binder.bind();
  const t=$('pull');if(!t)return;
  const host=t.parentElement;
  let initial=0,origin=0,at=0,down=false,moved=false,skip=false;
  const max=()=>Math.min(host.offsetWidth*.33,143);
  const position=(x,smooth=false)=>{
    at=Desk.clip(x,0,max());t.style.transition=smooth&&!Flow.still?'transform .44s cubic-bezier(.18,1.06,.34,1.08)':'none';
    t.style.transform='translateX('+at+'px) rotate('+(-3+at/max()*6)+'deg)';
  };
  const toggle=on=>{
    position(on?max():0,true);t.setAttribute('aria-expanded',on);
    $('ticketBack').hidden=!on;$('ticketStory').hidden=on;if(on)Flow.transition($('ticketBack'),'row');
  };
  t.onpointerdown=e=>{t.setPointerCapture(e.pointerId);initial=e.clientX;down=true;moved=false;origin=at};
  t.onpointermove=e=>{if(!down)return;let d=e.clientX-initial;if(Math.abs(d)>3)moved=true;if(moved)position(origin+d)};
  t.onpointerup=()=>{if(!down)return;down=false;if(moved){toggle(at>max()*.38);skip=true;setTimeout(()=>skip=false,20)}};
  t.onpointercancel=()=>{down=false;toggle(origin>0)};
  t.onclick=()=>{if(!skip)toggle(at===0)};
}

function preferences(){
  const items=[['general','常规','sliders'],['link','自选接口','link'],['about','数据与帮助','info']];
  if(!items.some(i=>i[0]===tab))tab='general';
  return `<div class="splitPane preferences">
    <aside class="glass column"><h2>设置</h2>${items.map(([id,text,sym])=>idbtn('settingsTab',icon(sym)+text,id,'prefTab '+(id===tab?'activeRow':''))).join('')}
     <div class="flexible"></div><small>博士值班室　1.6.2<br>非官方同人</small></aside>
    <section class="glass scroll fields"><div class="line"><h2>${items.find(i=>i[0]===tab)[1]}</h2>${tab==='link'&&!link.localOnly?btn('tour','配置引导','tutorial',0,'pill'):tab==='general'?btn('tour','本页引导','tutorial',0,'pill'):''}</div>${preferenceBody()}</section>
    </div>`;
}
function preferenceBody(){
  const p=state.prefs;
  const option=(k,label,detail,items)=>`<div class="option"><div><b>${label}</b>${detail?'<p>'+detail+'</p>':''}</div>${items?segments(items,p[k],'opt-'+k):idbtn('flip','<i></i>',k,'switch '+(p[k]?'set':''),'role="switch" aria-checked="'+p[k]+'" aria-label="'+label+'"')}</div>`;
  if(tab==='general')return [
    '<h3 class="groupLabel">桌角显示</h3>',
    option('loft','桌角坐桌阿米娅','让阿米娅坐在极简计时胶囊上方，仅在干员来访时冒泡，缩成挂件或开启隐私时自动隐藏。'),
    option('compact','只留时间和挂件','收成紧凑小条，点右上角双箭头随时展开。'),
    option('scale','终端大小','缩成挂件后也按此比例显示。',['小','标准','大']),
    option('glass','桌角玻璃','调整常驻条底色浓度。',['深色','平衡','通透']),
    option('motion','终端动效','跟随系统减少动态效果。',['静止','轻动','灵动']),
    option('top','窗口置顶','只影响桌角终端。'),
    '<h3 class="groupLabel">专注、提醒与氛围</h3>',
    option('mode','来信频率','默认轻声，开班前 8 分钟和最后 5 分钟不弹出文字。',quietLabel),
    option('peeks','来信预览','提示约 8 秒。只想看未读数时选关闭。',['关闭','一句话','仅名字']),
    option('privacy','桌角隐私','隐藏姓名、好感与记忆，私聊不附长期记忆。'),
    option('tone','阿米娅语气','调整桌角与首页的回应风格。',Assistant.names),
    `<div class="option"><div><b>办公室布景</b><p>默认跟随系统时间，在早晨、上午、下午、傍晚、夜晚五套光景间自动切换。</p></div><select id="sceneSelect" class="sceneSelect" aria-label="办公室布景">${[['0','按系统时间自动（当前：'+Flow.periodFor(frame.now,0).label+'）'],['1','固定 · 早晨 (05–08时)'],['2','固定 · 上午 (09–12时)'],['3','固定 · 下午 (13–16时)'],['4','固定 · 傍晚 (17–19时)'],['5','固定 · 夜晚 (20–04时)']].map(([v,text])=>`<option value="${v}" ${+v===(p.scene||0)?'selected':''}>${text}</option>`).join('')}</select></div>`,
    `<div class="line option"><div><b>每次休息</b><p>交班后手动开始，不计入专注时长。</p></div><div class="gap">${round('restLen','min','减少一分钟',-1)}<b class="num">${p.breakMinutes} 分钟</b>${round('restLen','plus','增加一分钟',1)}</div></div>`,
    option('lock','锁屏时暂停','休眠或退出时始终暂停。'),
    option('chime','结束提示音','交班与休息结束时播放系统轻提示音。'),
    `<div class="buttons">${btn('reset','复位到右下角','home')}${btn('passthrough','穿透鼠标点击','arrow')}</div><small>开启穿透后，可在菜单栏菱形图标中恢复。</small>`].join('');
  if(tab==='link'){
    if(link.localOnly)return `<div class="safety"><h3>这份体验完全离线</h3><p>体验页不会保存密钥或发送请求。请在 Mac 应用的「设置 → 自选接口」里添加自己的服务。即使不接入，也可以阅读全部本地信件。</p></div>${btn('nav','回到通讯','mail','mail','action small')}`;
    const origin=state.letters.find(m=>m.id===apiOrigin);
    const dirty=hasDirtyAPI();
    return `${origin?`<div class="returnChat">${btn('returnChat',p.privacy?'返回原对话':'回到与'+sender(origin)+'的对话','back',origin.id,'soft')}<small>${Chat.hasDraft(origin.id)?'草稿已保留，尚未发送':'返回后再发送消息'}</small></div>`:''}<div class="safety"><div class="gap">${icon('lock',17)}<b>${link.host?link.ambient?'舰内自动续写已开启':link.imageModel?'已连接自选接口 · 生图已启用（'+esc(link.imageModel)+(link.imageHost?' · 独立地址':'')+'）':'已连接自选接口':'默认离线'}</b></div>
      <p>${dirty?'有尚未保存的更改，请点击下方「保存连接」使其生效。':'兼容 Chat Completions。今天已请求 '+(link.used||0)+' 次，包含失败请求。'}</p></div>
      <h3 class="groupLabel">对话接口</h3>
      ${field('providerHost','对话接口地址',link.host||'','https://示例地址/v1','maxlength="480"')}
      ${field('providerModel','对话模型',link.model||'','如 qwen4-max / gpt-4o','maxlength="96"')}
      ${field('providerKey','对话 API 密钥','',link.hasKey?'已保存 · 留空保留当前密钥':'可选，保存在系统钥匙串','type="password" maxlength="2048" autocomplete="new-password"')}
      <h3 class="groupLabel">生图接口（选填 · 支持与对话模型分开配置）</h3>
      ${field('providerImageModel','生图模型',link.imageModel||'','如 gpt-image-2 / qwen-image / qwen-image-2.0-pro','maxlength="96"')}
      ${field('providerImageHost','生图接口地址（留空则共用上方对话地址）',link.imageHost||'','如 https://生图服务地址/v1 或留空共用','maxlength="480"')}
      ${field('providerImageKey','生图 API 密钥（留空则共用上方密钥）','',link.hasImageKey?'已保存独立密钥 · 留空保留':'留空默认共用上方密钥（独立地址请填写对应密钥）','type="password" maxlength="2048" autocomplete="new-password"')}
      <div class="buttons">${btn('applyAPI',dirty?'保存更改（未生效）':'保存连接','check',null,'action small')}${btn('testAPI',linkTest?.testing?'测试中…':'测试连接','signal',null,'soft'+(linkTest?.testing?' isTesting':''))}${link.host?btn('forgetKey','移除连接','close'):''}</div>
      ${renderTestResult()}
      <label class="budgetSetting"><b>自动整理旧聊天</b>
      <select id="capacity" aria-label="模型上下文容量">${[...new Set([0,4096,8192,16384,32768,65536,131072,262144,524288,1048576,link.capacity??16384])].sort((a,b)=>a-b).map(k=>`<option value="${k}" ${k===(link.capacity??16384)?'selected':''}>${k?k.toLocaleString()+' tokens':'关闭'}</option>`).join('')}</select>
      <small>预计用到 75% 容量时，自动分批整理早期对话并保留原文。</small></label>
      <p class="helptext">支持 HTTPS 或本机回环 HTTP。对话与生图可配置不同的服务地址与密钥（均按域名隔离存于系统钥匙串，绝不串发）；点「测试连接」可分别验证对话与生图连通性。</p>
      <div class="guide">
        ${link.host?`<details class="dataUse"><summary>高级：舰内自动续写（${link.ambient?'已开启':'默认关闭'}）</summary>${autoStorySettings()}</details>`:''}
        <details class="dataUse"><summary>私聊会发送哪些内容？</summary><p>在来信底部输入，回车发送，Shift + 回车换行。回复上限为 400 字。发送后，服务会收到你的消息、角色设定、已选剧情和本信最近六轮对话。开启记忆后，还会附上这位干员的共同记忆。工作清单、私人手记和其他干员的记忆不会自动发送。</p></details>
        <div class="buttons">${btn('nav','回到通讯','mail','mail')+btn('clearAll','清除续聊记录','close')}</div>
      </div>`;
  }
  return `<div class="guide">
    <section><b>使用引导与快捷键</b><p>切到其他窗口复制内容时，值班台保持打开。按 ⌘W 或点右上角收起返回桌角，按 ⌘/ 可在任意页面呼出当前页高亮引导。</p>
     <div class="buttons">${btn('tourHome','打开首页引导','tutorial',0,'soft')}${btn('help','快捷键与说明','info')}</div></section>
    <section><b>本机数据与记忆</b><p>默认不联网。专注记录、工作清单和来信仅存在本机，密钥单独存在系统钥匙串。共同记忆可按干员随时查看、忘掉或清空。</p>
     <div class="buttons">${btn('notebook','管理全部记忆','book',-1,'soft')}${btn('storage','在访达中显示','archive')}${btn('export','导出专注记录','download')}</div></section>
    <section><b>非官方同人创作</b><p>五时段办公室背景由 AI 绘制，随系统时间切换。${crew.length} 份人设概括参考 PRTS Wiki 及国服社区数据快照，对话与日常均为同人文字。</p></section>
    </div>`;
}
function autoStorySettings(){
  const select=(id,title,ls,val)=>`<label>${title}<select id="${id}">${ls.map(([n,label])=>`<option value="${n}" ${n===val?'selected':''}>${label}</option>`).join('')}</select></label>`;
  return `<section class="lifeApi"><b>舰内自动续写</b>
  <p>增强时，向已保存的服务发送现场两人的名字、人物简介和当段本地对白。沉浸时还会附上时段、虚构事务、排班、熟悉程度、前情，以及阿米娅在场时的一项约定。不会发送工作清单、手记正文或以往的接口回复。</p>
  <div class="buttons">
  ${select('autoMode','模式',[[0,'关闭'],[1,'增强'],[2,'沉浸']],link.ambient||0)}
  ${select('autoInterval','至少间隔',[15,30,60,90].map(n=>[n,n+' 分钟']),link.interval||30)}
</div>
  <p>只在值班遇到新对话时触发，静默或隐私时跳过。修改连接后自动关闭。</p>
  <label><input id="autoConsent" type="checkbox"> 同意自动发送以上片段，可能产生费用</label>
  <div class="buttons">${btn('lifeAPI','应用设置','check',1,'soft')}${link.ambient?btn('lifeAPI','立即关闭',null,0,'soft'):''}</div>
  <small>${esc(link.recent||'')}</small></section>`;
}
// Session only. Hiding the desk always clears the secret, even on another tab.
let serviceDraft=null,apiOrigin=0,viewingImage='',linkTest=null;
function renderTestResult(){
  if(!linkTest)return '';
  const row=(label,item)=>{
    if(!item)return '';
    const cls=item.status==='ok'?'ok':item.status==='fail'?'fail':'wait';
    const mark=item.status==='ok'?'✓':item.status==='fail'?'✕':'…';
    return `<div class="testRow ${cls}"><i class="testBadge">${mark}</i><div class="flexible"><b>${label} · ${esc(item.model||'')}</b><small>${esc(item.detail||'')}</small></div></div>`;
  };
  return `<div class="testCard" role="status">${row('对话模型',linkTest.chat)}${row('生图模型',linkTest.image)}</div>`;
}
function clearDraftKey(){if(serviceDraft){serviceDraft.providerKey='';serviceDraft.providerImageKey=''}}
function hasDirtyAPI(){
  if(!serviceDraft)return false;
  return (serviceDraft.providerHost||'').trim()!==(link.host||'')
    ||(serviceDraft.providerModel||'').trim()!==(link.model||'')
    ||(serviceDraft.providerImageModel||'').trim()!==(link.imageModel||'')
    ||(serviceDraft.providerImageHost||'').trim()!==(link.imageHost||'')
    ||!!(serviceDraft.providerKey||'').trim()
    ||!!(serviceDraft.providerImageKey||'').trim()
    ||+(serviceDraft.capacity??(link.capacity??16384))!==(link.capacity??16384);
}
function bindAPI(){
  const host=$('providerHost');if(!host)return;
  const fields=['providerHost','providerModel','providerKey','providerImageModel','providerImageHost','providerImageKey','capacity'];
  for(const key of fields){
    const el=$(key);if(!el)continue;
    if(serviceDraft&&serviceDraft[key]!=null){
      if(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===String(serviceDraft[key])))el.value=serviceDraft[key];
    }
    el.addEventListener('input',()=>{
      if(key==='providerHost'&&$('providerKey').value){
        $('providerKey').value='';toast('对话地址已改动，请重新填写对话密钥。');
      }
      if(key==='providerImageHost'&&$('providerImageKey')?.value){
        $('providerImageKey').value='';toast('生图地址已改动，请重新填写生图密钥。');
      }
      serviceDraft=Object.fromEntries(fields.map(k=>[k,$(k)?.value??'']));
      const btnSave=page.querySelector('[data-do=applyAPI]');
      if(btnSave)btnSave.lastChild.textContent=hasDirtyAPI()?'保存更改（未生效）':'保存连接';
    });
  }
  if(!link.host&&!Tour.active&&!modal)host.focus({preventScroll:true});
}
function apiResponse(data){
  if(data.profile)link=data.profile;
  if(data.kind==='sync')return;
  if(data.kind==='compress'){
    if(activePage==='mail')render(false);
    if(data.message)toast(data.message);
    return;
  }
  if(data.kind==='archive'){
    if(modal==='notebook')renderSheet(false);
    if(data.message)toast(data.message);
    return;
  }
  if(data.kind==='testProgress'||data.kind==='test'){
    if(data.test)linkTest=data.test;
    else if(data.kind==='test')linkTest=null;
    if(activePage==='prefs'&&tab==='link'){
      render(false);
      page.querySelector('.testCard')?.scrollIntoView({block:'nearest',behavior:Flow.still?'auto':'smooth'});
    }
    if(data.kind==='test'&&data.message)toast(data.message);
    return;
  }
  if(data.kind==='saved'){
    linkTest=null;
    if(data.remove||data.connectionSaved)serviceDraft=null;
    else clearDraftKey();
    if($('providerKey'))$('providerKey').value='';
    if($('providerImageKey'))$('providerImageKey').value='';
    if(activePage==='prefs'&&tab==='link'){
      const opened=[...page.querySelectorAll('.dataUse')].map(d=>d.open);
      render(true);
      page.querySelectorAll('.dataUse').forEach((d,i)=>{if(opened[i])d.open=true});
    }else if(activePage==='mail'&&!Chat.deferRender())render(false);
    if(data.remove&&modal==='forgetKey')closeSheet();
  }
  const source=pending&&data.requestID===pending.requestID&&(!viewOn||activePage!=='mail'||selection!==pending.id)?Chat.waitingFor()+' · ':'';
  Chat.result(data);
  if(data.message)toast(source+data.message);
}
function panelAction(type,value,node) {
  const s=state,n=Number(value),a=s.active;
  if(type?.startsWith('opt-')){pref(type.slice(4),n);return}
  switch(type){
    case 'bond':case 'bondLater':case 'bondStep':case 'bondConfirm':RelationshipView.act(type,value);break;
    case 'chooseRoom': roomName=value;renderSheet(false);layer.querySelector('.sheetBody').scrollTop=0;Flow.transition(layer.querySelector('.logRows'),'row');break;
    case 'shipChannel':roomName='';shipFilter=n;renderSheet(false);layer.querySelector('.sheetBody').scrollTop=0;Flow.transition(layer.querySelector('.logRows'),'row');break;
    case 'setMode':closeSheet();pref('mode',n);break;
    case 'hush':closeSheet();send('quiet',0,a.hush>a.elapsed?'':'all');break;
    case 'shelf':case 'binder':case 'browse':case 'turnBook':case 'bindOne':case 'bindDone':case 'bookReset':case 'editBook':case 'exportBook':Binder.action(type,n);break;
    case 'timeTab':openSheet(n?'untilInput':'timeInput');break;
    case 'quarter':Planner.set(n);break;
    case 'untilStart':Planner.start();break;
    case 'minuteOK':{
      const val=$('minuteInput').value.trim();if(!/^\d{1,3}$/.test(val)||+val<5||+val>240){toast('请输入 5 到 240 之间的整数。');$('minuteInput').focus();return}
      closeSheet();Flow.ruler?.to(+val);break;
    }
    case 'pickTask':taskDraft=n;renderSheet(false);Flow.transition(layer.querySelector('.jobDetail'),'row',215);break;
    case 'route':closeSheet();if(!a&&taskDraft!==s.prefs.task)pref('task',taskDraft);send('setRoute',0,n);break;
    case 'endNow':closeSheet();post('stop');break;
    case 'addWork':{const v=$('workEntry').value.trim();if(!v){toast('先写下工作内容。');return}
      if(s.work.filter(w=>!w.done).length>=30){toast('清单里还有 30 项。勾掉一件再添加。');return}
      $('workEntry').value='';workDraft='';send('addWork',0,v);break}
    case 'chooseWork':closeSheet();send('chooseWork',n);break;
    case 'editTask':{editor=n;renderSheet(false);const el=$('editWork');el?.focus({preventScroll:true});el?.select();break}
    case 'editOK':{const v=$('editWork').value.trim();if(!v){toast('工作标题不能为空。');return}const i=editor;editor=null;send('editWork',i,v);break}
    case 'editCancel':editor=null;renderSheet(false);break;
    case 'removeAsk':picked=n;openSheet('confirmRemove');break;
    case 'removeYes':send('removeWork',n);openSheet('work');break;
    case 'care':
      if(a){send('care',n);if(n===7)toast('五分钟内不弹来信。')}
      else{localTalk.push(n);if(localTalk.length===offDutyTalk.length) localTalk=[n];renderSheet(false);Flow.transition(layer.querySelector('.talkLine'),'message')}
      break;
    case 'callField':
    case 'openDoor':
      if(Desk.currentMail(s))openMessage(Desk.currentMail(s).id);
      else if(a?.paused)toast('正在暂停。继续计时后再收信。');
      else if(a){ephemeral={door:s.nextMail};post('visit',{value:type==='callField'?'onsite':''})}
      else toast('开始一班后就能收信。');
      break;
    case 'resetMail':Folio.reset('mail');subList=0;openMessage(selection||s.letters[0]?.id||0);break;
    case 'mailPage':Folio.turn('mail',n);break;
    case 'logPage':Folio.turn('log',n);break;
    case 'subList':Folio.reset('mail');subList=n;if(n&&!s.keep.length){render(false);break}openMessage((n?s.letters.find(m=>s.keep.includes(m.id)):s.letters[0])?.id||0);break;
    case 'readAll':post('readAll');break;
    case 'respond':{
      const targetID=Number(node?.dataset.mail)||selection;
      if(Chat.respond(value,targetID))send('reply',targetID,value);break;
    }
    case 'favoriteLetter':send('keep',n,undefined,{merge:true});break;
    case 'compressChat':{
      const m=s.letters.find(x=>x.id===n)||query();
      if(!m||!link.host||link.localOnly||pending||link.busy)break;
      post('apiCompress',{id:m.id,host:link.host,model:link.model,state:mailState(m)});
      break;
    }
    case 'backToWork':if(a)post('hideDesk');else change('home');break;
    case 'profile':person=n;tag='all';jobFilter=-1;search='';change('users');document.querySelector('.personRow.activeRow')?.scrollIntoView({block:'nearest'});break;
    case 'resetPeople':tag='all';jobFilter=-1;search='';render(true);$('crewQuery').focus();break;
    case 'findFirst':if(matches().length){
      panelAction('choosePerson',String(matches()[0]));
      ($('profile').querySelector('[data-do=direct]')||$('profile').querySelector('button'))?.focus();
    }break;
    case 'choosePerson':{
      person=n;const pane=$('profile');pane.innerHTML=bio(n);pane.scrollTo(0,0);
      document.querySelectorAll('.personRow').forEach(el=>el.classList.toggle('activeRow',+el.dataset.v===n));Flow.transition(pane.querySelector('.heroId'),'row',220);break;
    }
    case 'radioPick':closeSheet();send('invite',n);break;
    case 'invite':toast(s.queue===n?'已取消下封约定。':'已约 '+crew[n].name+' 写下一封信。');send(type,n);break;
    case 'buddy':toast(s.buddy===n?'已回到按事务安排。':'下一班开始，和 '+crew[n].name+' 一起值班。');send('buddy',n);break;
    case 'star':case 'mute':send(type,n);break;
    case 'noteTab':noteTab=n;render(false);break;
    case 'selectLog':noteTab=0;logId=n;$('logPaper')?.scrollTo(0,0);render(false);Flow.transition($('logPaper'),'row');break;
    case 'gotoLog':closeSheet();activePage='note';noteTab=0;logId=n;Folio.link('log',n);render(true);break;
    case 'pin':send('pin',n);toast(s.pinned.includes(n)?'已收回手记。':'已放到桌边。');break;
    case 'note':logId=n;openSheet('note');break;
    case 'saveNote':{
      const value=$('noteText').value,carry=!!$('carryNote')?.checked;noteDrafts.delete(logId);closeSheet();send('journal',logId,value,{carry});toast(carry&&value.trim()?'已保留到下一班。':'手记已保存。');break
    }
    case 'settingsTab':if(tab===value)return;tab=value;render(true);break;
    case 'flip':pref(value,!s.prefs[value]);break;
    case 'restLen':pref('breakMinutes',Desk.clip(s.prefs.breakMinutes+n,1,30));break;
    case 'reset':case 'storage':case 'export':case 'passthrough':post(type);break;
    case 'apiSettings':apiOrigin=activePage==='mail'&&!modal?selection:0;tab='link';change('prefs');break;
    case 'returnChat':{
      if(apiOrigin&&state.letters.some(m=>m.id===apiOrigin)){
        const id=apiOrigin;apiOrigin=0;openMessage(id);$('writeInput')?.focus({preventScroll:true});
      }
      break;
    }
    case 'sendAPI':Chat.submit();break;
    case 'imagineAPI':Chat.imagine();break;
    case 'pickImage':if(Chat.canAttachImage())post('pickImage');break;
    case 'removeImage':Chat.removeImage(n);break;
    case 'viewImage':if(value&&!s.prefs.privacy){viewingImage=value;openSheet('lightbox')}break;
    case 'saveImage':if(value)post('saveImage',{value});break;
    case 'copyImage':if(value)post('copyImage',{value});break;
    case 'recoverDraft':Chat.recover(n);break;
    case 'lifeAPI':{
      const mode=n?+$('autoMode').value:0,confirm=$('autoConsent').checked;
      if(mode&&!confirm){toast('请确认自动发送范围和费用。');return}
      post('apiLife',{value:mode,interval:+$('autoInterval').value,confirm});break;
    }
    case 'applyAPI':
      clearDraftKey();post('apiSave',{capacity:+$('capacity').value,host:$('providerHost').value.trim(),model:$('providerModel').value.trim(),key:$('providerKey').value.trim(),imageModel:$('providerImageModel')?.value.trim()||'',imageHost:$('providerImageHost')?.value.trim()||'',imageKey:$('providerImageKey')?.value.trim()||''});
      $('providerKey').value='';if($('providerImageKey'))$('providerImageKey').value='';break;
    case 'testAPI':{
      if(linkTest?.testing)return;
      const h=$('providerHost')?.value.trim()||'',m=$('providerModel')?.value.trim()||'',k=$('providerKey')?.value.trim()||'';
      const im=$('providerImageModel')?.value.trim()||'',ih=$('providerImageHost')?.value.trim()||'',ik=$('providerImageKey')?.value.trim()||'';
      if(!h||!m){toast('请先填写对话接口地址和对话模型再测试。');return}
      post('apiTest',{host:h,model:m,key:k,imageModel:im,imageHost:ih,imageKey:ik});
      break;
    }
    case 'forgetKey':openSheet('forgetKey');break;
    case 'forgetYes':post('apiForget');break;
    case 'clearOne':case 'clearAll':if(pending||link.sorting){toast('请等回信或旧信整理结束后再清除。');break}picked=type==='clearOne'?n:0;openSheet('clearOnline');break;
    case 'clearYes':{
      if(modal!=='clearOnline'||picked!==n||pending||link.sorting)return;
      const who=n?s.letters.find(x=>x.id===n)?.who:undefined;
      closeSheet();send('eraseOnline',n,undefined,n?{who}:{all:true});toast('已清除所选续聊。');break;
    }
  }
}

// Shared contact rendering in chat, crew, private notebook and duty feed.
function contactFace(i,extra=''){
 const slot=portraitOrder.indexOf(crew[i].name),n=slot-1;
 if(slot<=0)return '<i class="faceTile amFace '+extra+'" aria-hidden="true"></i>';
 const sheet=Math.floor(n/36),cell=n%36,rows=sheet===5?4:6;
 return `<i aria-hidden="true" class="faceTile face${sheet} ${extra}" style="background-position:${cell%6*20}% ${Math.floor(cell/6)*100/(rows-1)}%"></i>`;
}
const RelationshipView=(()=>{
 let who=-1,mode='',revision=0;
 function summary(i,compact=false){
   if(!Affection.eligible(i)||state.prefs.privacy)return '';
   const p=Affection.points(state,i),label=Affection.label(state,i),ask=Affection.offered(state,i);
   return idbtn('bond',icon('heart',15)+'<b>'+esc(ask?'等你回应':Affection.canAsk(state,i)&&!state.affection?.by[i]?.friends?'可表白':label)+'</b><span>好感 '+p+'</span>'+(compact?'':'<i><em style="width:'+p+'%"></em></i>'+icon('next',14)),i,
    'bondChip '+(compact?'short ':'')+(Affection.isPartner(state,i)||ask?'closeBond':''),'aria-label="'+esc(crew[i].name)+' 好感度 '+p+' '+label+'"');
 }
 function opening(m){
   if(!Affection.announcing(state,m))return '';
   return `<div class="confession"><p>${esc(Affection.invitation(m.who))}</p>${btn('bond','回应心意','heart',m.who,'soft')}</div>`;
 }
 function sheet(){
   const i=who;
   if(state.prefs.privacy||!Affection.eligible(i)||revision!==state.affection.serial)return null;
   const d=state.affection,b=d.by[i],p=Affection.points(state,i),name=crew[i].name;
   const partner=Affection.isPartner(state,i),offer=Affection.offered(state,i);
   const hero=`<div class="bondHero">${contactFace(i)}<div><h2>${esc(name)}</h2><div class="line"><b>${Affection.label(state,i)}</b><span>好感度　${p} / 100</span></div><div class="bar"><i style="width:${p}%"></i></div></div></div>`;
   if(mode){
     const question=mode==='separate'?'结束和'+name+'的恋人关系？':mode==='friends'?'和'+name+'只做朋友？':mode==='accept'?'接受'+name+'的心意？':'向'+name+'表白，确认在一起？';
     const help=mode==='separate'||mode==='friends'?'好感度和往事都保留。对方会尊重你的决定，不再主动表白。':'确认后，你们是彼此唯一的恋人。其他干员继续以朋友的身份相处。';
     return ['确认心意',hero+`<h3>${esc(question)}</h3><p>${help}</p><div class="buttons">${btn('bondConfirm',mode==='separate'?'确认结束':mode==='friends'?'只做朋友':'确认在一起',null,i,'action small')}${btn('bond','返回',null,i)}</div>`,'bondSheet'];
   }
   const locked=d.partner>=0&&!partner;
   const turns=b?.shift===(state.active?.id??state.next-1)?b.turns||0:0;
   const last={friends:'你们说好了只做朋友。',separate:'你们已回到朋友关系。'}[b?.decision]||'';
   const deferred=offer&&b?.deferred===b?.offer;
   const hint=deferred?'你之前先收起了这段话。想好后，随时可以在这里答复。':offer?'选「再想想」会收起这段话。想好后，点「等你回应」回来。':partner?'从 '+new Date(d.since).toLocaleDateString('zh-CN')+' 开始，你们成了恋人。':locked?'你已和'+crew[d.partner].name+'成为恋人。你和'+name+'仍然可以增进友情。':state.muted.includes(i)?(p>=80?'恢复来信后才能表白。':'已静音，恢复来信后可继续增进好感。'):b?.friends?last+'对方不会再主动表白。你仍可以先开口。':p<80?'再增加 '+(80-p)+' 点好感就能表白。达到 90 后，对方也可能先开口。':'你可以主动表白，也可以再相处一阵。';
   const actions=partner?btn('bondStep','回到朋友关系',null,'separate','key'):Affection.canAsk(state,i)?btn('bondStep',offer?'我也喜欢你':'向对方表白','heart',offer?'accept':'confess','action small')+(b?.friends?'':btn('bondStep','只做朋友',null,'friends','soft')):'';
   return ['我们的关系',hero+(offer?`<p class="confession">${esc(Affection.invitation(i))}</p>`:'')+`<p>${esc(hint)}</p><div class="buttons">${actions}${offer?(deferred?btn('dismiss','先收起',null,null,'pill'):btn('bondLater','再想想',null,i,'pill')):''}</div>
    <div class="bondSteps"><div class="line"><b>本班私聊计分</b><span>${turns} / 4 轮</span></div><div class="turnBars">${[0,1,2,3].map(k=>'<i class="'+(k<turns?'earned':'')+'"></i>').join('')}</div>
    <small>${p===100?'好感已满，仍然可以继续聊天。':turns>=4?'本班私聊已计满，可以继续聊。下一班重新计分。':'每轮私聊 +3，开始下一班时重新计数。'}<br>每班首次见面 +2，首次回应 +4，兑现约定 +8。</small></div>
    <small>全员成年平行世界 · 只在你确认后成为唯一恋人。</small>`,'bondSheet'];
 }
 function act(type,v){
   if(type==='bond'){
     who=+v;mode='';revision=state.affection.serial;openSheet('bond');return;
   }
   if(modal!=='bond'||revision!==state.affection.serial)return;
   if(type==='bondLater'&&+v===who&&!mode){
     closeSheet();send('relationship',who,'defer',{serial:revision});return;
   }
   if(type==='bondStep'){mode=v;renderSheet(true);return}
   if(type==='bondConfirm'&&+v===who&&mode){
     if(pending){toast('等这条私信送达后再确认。');return}
     closeSheet();send('relationship',who,mode,{serial:revision});mode='';
   }
 }
 return {summary,sheet,opening,act};
})();


