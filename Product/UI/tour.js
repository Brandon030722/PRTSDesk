'use strict';
// Only observe the current page. No simulated clicks, automatic reads or form submissions.
const Tour=(()=>{
 let root=null,steps=[],index=0,focusBefore=null,scrolls=[],raf=0;
 let mode='guide',practiceStep=0,answers=[];
 const nav=key=>'#header [data-v="'+key+'"]';
 const op=name=>'#page [data-do="'+name+'"]';
 function route(){
   const list=[];
   const add=(selector,title,text)=>{if(document.querySelector(selector)?.getClientRects().length)list.push({selector,title,text})};
   const mail=()=>add(nav('mail'),'听听干员想说什么','这里收着大家的来信。先读便签，挑一句回应。也可以在底部直接写回信。');
   const settings=()=>add(nav('prefs'),'想自己写回信？','在「自选接口」保存连接后就能续聊。点页面里的「配置教程」，我会陪您填完每一项。');
   const scope=modal?'#layer ':'#page ';
   const point=(target,title,text)=>add(scope+target,title,text);
   const action=(key,title,text)=>point('[data-do="'+key+'"]',title,text);
   const book=()=>{
     if(state.prefs.privacy){
       point(modal?'.sheetBody p':'.lifeMemory','隐私模式已开启','记忆暂时隐藏，私聊也不会附上这些记录。要重新查看，请到设置里关闭桌角隐私。');return;
     }
     point('#memoryOwner','先选一个人','只想看某个人的事？在这里选名字。整理旧信也按这个名单发送，选「全部」会包括其他干员。');
     point('.firstMemory .buttons','聊出第一条记忆','从干员档案打开私聊。说一件想让对方记住的事，收到回复后再回来看看。');
     point('#noteFind','找一句记得的话','试着搜「甲板」或「晚饭」。按 Esc 清空搜索。搜到的内容只影响显示，不会缩小整理范围。');
     action('onlyPlans','只看约定','再点「显示全部」恢复列表。还没兑现的约定，可以回到对话里决定下一步。');
     point('.savedChat:not([hidden]) [data-do=read]','回到那封信','点进原信看当时说了什么。有进展的约定，会带你回到后续对话。');
     point('.archiveBox .line',link.sorting?'暂停整理':'整理以前的聊天',link.sorting?'暂停后，下次会从还没完成的批次继续。':link.host?'先核对名字、批次和预计请求数。确认后才会把旧信、对话和本人已有记忆分批发给所选服务。':'连接自选接口后，才能把旧信分批整理成记忆。旧信仍保存在本机。');
     point('.savedChat:not([hidden]) [data-do=forgetOne]','只忘掉这一条','请先核对这条记忆。确认忘掉后，原信仍在，其他记忆也会保留。');
     action('manageBook','管理所有人的记忆','这里会打开舰内的记忆设置。「清空并停止记忆」会影响所有人，即使你只选了一个名字。');
     action('lifeForget',state.life.enabled?'清空前先看范围':'重新开启记忆',state.life.enabled?'清空会移除全部共同记忆和助理手记，保留原信和关系。下一步可以取消。':'开启后会开始记录新事情，已经清空的记忆不会自动回来。');
   };
   if(modal==='notebook')book();
   else if(modal==='bond'){
     point('.bondHero','好感度怎么增加？','见面、回信和完成约定都能增加好感。同一位干员每班前四轮私聊计分，约定兑现一次加 8 点。');
     point('.bondSheet .sheetBody > p:last-of-type','想再近一步？','好感到 80 可以主动表白，90 以后对方也可能先开口。同一时间只能有一位恋人。');
     point('.bondSteps','还有几轮计分？','每次开始新一班，私聊计数会重置。四轮后仍能继续聊天和兑现约定。');
     if(layer.querySelector('[data-do=bondStep]'))point('.bondSheet .buttons','最后由你决定','选择后还有一次确认。只做朋友会保留好感和往事，对方以后不会主动表白。');
   }else if(activePage==='prefs'&&tab==='link'&&!link.localOnly){
     action('returnChat','接着写刚才的话','连接保存后，点这里找回原来的对话和草稿。不会自动发送。');
     add('#providerHost','填服务地址','粘贴服务商给的兼容地址，例如 https://example.com/v1。可以切出去复制，回来时这里还开着。');
     add('#providerModel','填写模型名','照着服务商提供的模型 ID 填写，保留大小写、数字和短横线。这里不用写角色设定。');
     add('#providerKey','密钥只放在这里','沿用原地址和密钥时可以留空。保存后密钥放进 Mac 钥匙串。收回桌角会清空尚未保存的密钥。');
     add('#capacity','什么时候整理聊天？','选模型支持的容量。估计用到四分之三时会自动整理旧内容，额外调用按服务商计费。');
     add(op('applyAPI'),'保存连接','保存不会发消息。默认只在您主动发送时请求服务，工作清单和私人手记不会自动附带。');
     add('#autoMode','想让走廊更热闹？','这里可选增强或沉浸。勾选授权并应用后，才会自动续写。每次调用都可能产生费用。');
     add(nav('mail'),'去通讯里试一试','打开一封来信，在底部写一句话。回车发送，Shift + 回车换行。');
   }else if(activePage==='mail'){
     point('#mailFind','翻一翻来信','输入关键词查找，按 Esc 清空搜索。⌘F 随时回到搜索框。');
     action('profile','看看是谁来了',page.querySelector('.chatHeader')?'点头像打开这位干员的档案。':'还没有打开来信。可以先看助理档案，或到干员页找想联系的人。');
     action('bond','查看关系','点好感度看你们的关系。收到表白时也可以晚些再回应。');
     action('favoriteLetter','留住这封信','点书签收藏，再点一次就会取消收藏。');
     point('.choicesInline','先回一句',page.querySelector('[data-do=planNow]')?'现在能赴约就答应。忙的话可以下次再约，也可以直接婉拒。':'这里的选项在本机完成。不同的选择会改变接下来的对话。');
     action('notebook','上次说到哪儿了？','这里先显示对方的记忆。点名字能换人，点「回到原信」就能找回那段对话。');
     point('.firstChat','第一次私聊',link.host?'可以直接打字。回车后才会通过接口发送。':'先写草稿，点「连接接口」填好设置，再回到这段对话发送。');
     point('.composer','自由聊天',link.localOnly?'体验版只开放本地选项。Mac 版可以连接自己的接口。':link.host?'回车发送，Shift + 回车换行。每次发送可能收费。失败的消息可以换回，正在写的下一句也会保留。':'可以先写草稿，再连接自己的接口。保存连接以后回来，回车才会发送。');
     if(!link.host&&!link.localOnly)settings();
   }else if(activePage==='life'){
     point('.shipTabs','走廊、排班和手记','看大家刚才聊了什么，查谁正当班，或者翻一翻以前的约定。');
     if(page.querySelector('[data-do=shipView][data-v=memory].now'))book();
     else if($('lifeQuery')){
       point('#lifeQuery','找人或找舱室','搜名字、地点或正在做的事。按 Esc 清空。点排班中的名字看档案，再点顶部「舰内」回到这里。');
       action('shipOn','谁在当班？','按本机时间轮班。只看当班时，休息中的干员会暂时从列表里隐藏。');
       action('clearRoster','找不到人？','清除搜索和当班筛选，重新显示完整排班。');
     }else{
       action('shipThread','跟进同一件事','点带章节编号的标签或「待续」筛出同一段故事。点「全部动态」回到走廊。');
       action('shipGreet','接一句话','人还在门口时，可以点这里打个招呼。来不及也没关系，谈话会留在走廊。');
       point('.lifeQuestion .buttons','约好下班做什么','点一句你想说的话，把下班后的安排告诉助理。这班临时加时，她也会知道。');
       point('.lifeInset [data-do=nav]','从值班开始','先回值班台安排一班。开始以后，在这里可以和助理约好下班做什么。');
       point('.lifeInset [data-do=notebook]','回顾共同记忆','这里直接打开助理的记忆。想看所有人，用上方的「记忆」。');
     }
   }else if(activePage==='users'){
     point('#crewQuery','找到熟悉的干员','输入代号或别名，回车选中第一位。Esc 清空搜索。独立档案可以阅读，不参加日常排班。');
     action('resetPeople','回到全部干员','没有匹配的档案时，点这里取消搜索和筛选。');
     point('#profile .bondChip','看看你们的关系','好感到 80 可以表白，90 以后对方也可能先开口。最后由你确认。');
     action('direct','发消息','不用开始值班。打开对话后可以先写草稿，按回车才会发送。');
     point('#profile [data-do=notebook]','共同记忆','看看你们聊过的事，或从记忆回到当时的对话。每个人单独记录。');
     action('star','下次更快找到','标为常联系后，可以在左侧筛选「常联系」。');
     action('buddy','挑一位搭档','搭档每班协助你处理事务。单独约了下一封信时，先由约好的干员来。');
     if(state.muted.includes(person))action('mute','恢复来信','这位干员已静音。恢复来信后，可以再约对方写信。');
   }else if(activePage==='note'){
     point('.logStart [data-do=nav]','先完成一班','点这里去值班台。交班后，本页会留下这班的时长、工作和来信。');
     point('#logFind','找以前的班次','输入关键词查找过去的记录。按 Esc 清空搜索。');
     point('#logPaper [data-do=note]','写给下一班的自己',state.history[0]?.id===logId?'勾选「下一班提醒我」再保存。误关后可再打开接着写，退出应用前记得保存。':'可以补记这班的事。只有最近一班能勾选「下一班提醒我」。');
     add(nav('life'),'接着看那天的故事','到走廊点章节标签，可以把几班里发生的事串起来读。');
   }else if(activePage==='prefs'){
     if(tab==='general'){
       point('[data-do=flip][data-v=loft]','桌角看不到办公室？','先开启桌角办公室。只留时间和挂件、桌角隐私都会暂时隐藏办公室。');
       action('opt-mode','工作时别打扰','静默时可以自己打开通讯看信。轻声模式会避开开班前八分钟和最后五分钟。');
       point('[data-do=flip][data-v=privacy]','共享屏幕前','开启后，桌角隐藏名字和未读。私聊不再附上长期记忆，也不自动整理。');
       point('[data-do=flip][data-v=compact]','桌角只留时间','想恢复时，把鼠标移到挂件上，点右上角双箭头。');
       action('passthrough','点击穿透后怎么恢复？','启用后鼠标会点到桌角后方的窗口。想恢复，请点菜单栏里的菱形。');
       point('[data-do=settingsTab][data-v=link]',link.localOnly?'离线体验':'设置自由续聊',link.localOnly?'体验页不会保存密钥或连接服务。':'进入「自选接口」再点「配置教程」，可以逐项查看地址、模型和容量。');
     }else if(tab==='story'){
       action('opt-tone','选一种陪伴方式','切换口吻后，看看下面的助手短笺，挑一种你喜欢的说话方式。');
       point('[data-do=flip][data-v=duo]','办公室的第二把椅子','累计专注满 90 分钟后，部分进展里会出现两位同事的对话。');
       action('restLen','留出休息时间','交班后可以手动开始休息，休息不会计入专注时长。');
       point('.fields [data-do=nav][data-v=users]','找下一位写信的人','在档案里约下一封信，或者选一位搭档。');
     }else if(tab==='about'){
       action('help','查快捷键和桌角操作','⌘W 收回桌角。菜单栏的菱形可以找回窗口，也能关闭鼠标穿透。');
       action('storage','找到本机数据','工作、手记和对话保存在本机。已保存的密钥单独放在系统钥匙串。');
       action('export','导出前先看一眼','导出文件包含工作、手记和专注时长，分享前请检查是否有私人内容。');
     }else point('.safety','体验页完全离线','在这里可以看本地来信。Mac 版可以保存自己的接口。');
   }else{
     add('.wheel','博士，先定个时间','拖动时间尺调整值班长度，也可以点上方数字直接输入分钟数。');
     action('accept','收下交班简报','收下后就能安排下一班。简报和时长会留在手记里。');
     action('rest','歇一会儿','休息不会累计工作时长，结束后由你决定何时开始下一班。');
     const a=state.active,paused=(a||state.rest)?.paused;
     action('toggle',paused?'继续倒计时':'临时离开？',paused?'现在时间停住了。点继续，从上次停下的地方接着计时。':'点暂停，倒计时会停住。回来后点同一位置继续。');
     action('extend','再给我五分钟','点一次延长五分钟，预计交班时间也会跟着变。');
     action('jobs',a?'本班事务':'今天想做哪件事？',!a?'选一项舰内事务，会影响这班的来访和交接。':a.dispatched||a.returned?'事务已派发，在这里查看本班进展。下一班可以重新选择。':'本班事务已经定好，派发前还能调整处理方式。');
     point('#workDraft','给自己留个目标','比如「改完第三张图」。这里写的内容留在本机，不会随私聊发送。');
     action('start','开始值班','开始后值班台会收回桌角。点时间暂停，点信封回信，点头像回到这里。若已缩成挂件，先点一下展开。');
     action('endAsk','提前交班','需要提前结束时，点这里核对已工作时长，再确认交班。');
     action('stopRest','结束休息','回到值班台后，可以重新安排下一班。');
     action('quietSheet','临时需要安静？','点这里调整提醒。即使静默，仍可以自己打开通讯读信。');
     add(nav('life'),'来看看舰内日常','找一找谁在当班，或和我约好下班一起去食堂。没空参与时，大家会自己把事情办完。');
     mail();if(!link.localOnly)settings();
   }
   return list;
 }
 const target=()=>document.querySelector(steps[index]?.selector||'#tourRing');
 function stop(locate=false){
   if(!root)return;
   const el=locate===true?target():null;
   cancelAnimationFrame(raf);root.remove();root=null;
   layer.inert=false;$('header').inert=page.inert=!!modal;
   if(!el)for(const [i,box] of document.querySelectorAll('#page .scroll,#layer .scroll').entries())box.scrollTop=scrolls[i]||0;
   const control='button:not(:disabled),input:not(:disabled),select,textarea:not(:disabled),[tabindex="0"]';
   const next=el?(el.matches(control)?el:el.querySelector(control)):focusBefore?.isConnected?focusBefore:document.querySelector(modal?'.sheetGuide':'.tourOpen');
   next?.focus({preventScroll:true});
   if(el){
     el.scrollIntoView({block:'nearest'});
     if(!frame.reduce&&frame.prefs.motion)el.animate([{outline:'2px solid #83f4ff',outlineOffset:'4px'},{outline:'2px solid transparent',outlineOffset:'6px'}],{duration:1100});
   }
   scrolls=[];focusBefore=null;answers=[];
 }
 function place(){
   if(!root)return;
   const card=$('tourCard'),ring=$('tourRing'),w=root.clientWidth,h=root.clientHeight;
   if(mode!=='guide'){
     card.style.left=(w-card.offsetWidth)/2+'px';card.style.top=(h-card.offsetHeight)/2+'px';return;
   }
   const el=target();
   if(!el?.getClientRects().length){steps=route();show(0);return}
   const scroller=el.closest('.scroll');
   if(scroller&&scroller!==el&&scroller.scrollHeight>scroller.clientHeight){
     const offset=el.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
     scroller.scrollTop+=offset-34;
   }
   el.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
   const box=(el.closest('.entry')||el).getBoundingClientRect();
   const r=box.height<120&&box.top>68&&box.bottom<h-20?box:el.getBoundingClientRect();
   const x=Math.max(3,r.left-5),y=Math.max(3,r.top-5),rw=Math.min(w-3,r.right+5)-x,rh=Math.min(h-3,r.bottom+5)-y;
   ring.classList.toggle('low',y<28);
   ring.classList.toggle('alignRight',x+76>w);
   Object.assign(ring.style,{left:x+'px',top:y+'px',width:rw+'px',height:rh+'px'});
   const margin=10,gap=12;
   card.classList.remove('dense');
   const room=[x,w-x-rw,y,h-y-rh].map(v=>v-margin-gap);
   if(Math.max(...room.slice(0,2))<card.offsetWidth&&Math.max(...room.slice(2))<card.offsetHeight)card.classList.add('dense');
   const cw=card.offsetWidth,ch=card.offsetHeight;
   const clamp=(v,max)=>Math.max(margin,Math.min(max-margin,v));
   let left=x+(rw-cw)/2,top=y+(rh-ch)/2;
   if(room[0]>=cw&&y>52)left=x-cw-gap;
   else if(room[1]>=cw&&y>52)left=x+rw+gap;
   else top=room[3]>=ch||room[3]>=room[2]?y+rh+gap:y-ch-gap;
   card.style.left=clamp(left,w-cw)+'px';card.style.top=clamp(top,h-ch)+'px';
 }
 function reflow(){
   if(!root)return;
   cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
     if(!root)return;
     const current=steps[index],fresh=route();
     if(!fresh.length){stop();return}
     const n=fresh.findIndex(s=>s.selector===current.selector);
     const changed=JSON.stringify(steps)!==JSON.stringify(fresh);
     steps=fresh;index=Math.max(n,0);
     if(changed&&mode==='guide')show(index);
     else if(changed&&mode==='menu')menu();
     else place();
   });
 }
 const button=(key,label,value='')=>`<button type="button" data-tour="${key}" data-at="${value}">${label}</button>`;
 function paint(next,badge,title,body,focus){
   mode=next;root.dataset.mode=mode;
   $('tourCard').innerHTML=`<div class="tourContact"><i></i><div><small>${badge}</small><strong>阿米娅的值班指南</strong></div>${button('skip','退出')}</div>
   <h3>${esc(title)}</h3>${body}`;
   place();root?.querySelector(focus)?.focus({preventScroll:true});
 }
 function show(n){
   if(n<0||n>=steps.length){stop();return}
   index=n;
   const {title,text}=steps[index],last=index===steps.length-1;
   paint('guide',`高亮预览　${pad(index+1)} / ${pad(steps.length)}`,title,`<p>${esc(text)}</p>
     <div class="tourFoot">${button('menu','目录')}${button('practice','试一遍')}<span></span>
     ${index?button('back','上一步'):''}${button('next',last?'完成':'下一步')}</div>`,'[data-tour=next]');
 }
 function menu(){
   paint('menu','PRTS　/　快速查找','想先看哪一步？',`<div class="tourIndex">${steps.map(({title},i)=>button('jump',`<small>${pad(i+1)}</small>${esc(title)}`,i)).join('')}</div>
    <div class="tourFoot">${button('resume','返回指引')}<span></span>${button('practice','离线练习 · 回信与约定')}</div>`,'[data-at="'+index+'"]');
 }
 // Practice only changes the choices below. No API, runtime commands or saves.
 const scenes=[
   ['选一句回信','「博士，你的伞还在我这儿。下班一起走吗？」',['好啊，在门口等我。','我还得忙一会儿，你先走。']],
   ['一周后，兑现约定','「上回没看成流星雨，你说等天晴了再去。今晚一朵云都没有，还去吗？」',['好，甲板见','下次再约','这次算了']],
   ['又过了几班，收到表白','「我发现，最近哪怕只是去食堂，我也想先问问你。你愿意和我在一起吗？」',['我也喜欢你','再想想','只做朋友']]
 ];
 function practice(n){
   practiceStep=n;
   const result=[
     [answers[0]?'「那我把伞挂在你门口。别又淋着了。」':'「行。我去借把大点儿的伞，咱俩撑这把，肯定有个人得湿半边。」'],
     ['约定已接下。对方会去准备，之后再告诉你结果。','约定还留着，以后可以再约。','这次约定结束，不会再催你赴约。'],
     ['确认后，两人会成为彼此唯一的恋人。','你还没答复。想好了，可以从好感度入口回来。','好感和往事保留。对方不再主动表白，你仍能主动开口。']
   ];
   const feedback=n===1?result[0][0]:n===2?result[1][answers[1]]:'';
   let title,body;
   if(n<3){
     const [head,line,opts]=scenes[n];title=head;
     body=`${feedback?'<p class="tourResult">'+feedback+'</p>':''}<p class="tourQuote">${line}</p><div class="tourOptions">${opts.map((s,i)=>button('pick',s,i)).join('')}</div>`;
   }else if(n===3){
     title=answers[2]===0?'确认在一起？':'确定只做朋友？';
     body=`<p class="tourQuote">${result[2][answers[2]]}</p><div class="tourOptions">${button('rethink','返回')}${button('confirm',answers[2]===0?'确认在一起':'只做朋友')}</div>`;
   }else{
     title='练习完成';
     body=`<div class="tourRecap">${scenes.map(([head,,opts],i)=>`<p><small>${head}</small>${opts[answers[i]]}</p>`).join('')}</div><p>${answers[2]===0?'练习中已确认关系。实际操作时，点好感度就能查看。':result[2][answers[2]]}</p>`;
   }
   paint('practice','离线练习　/　'+(n>=3?'回顾':pad(n+1)+' / 03'),title,body+`<div class="tourFoot">${button('resume','返回指引')}<span></span>${n===4?button('practice','再试一次'):'<small>不发送消息 · 不计费 · 不改存档</small>'}</div>`,n===4?'[data-tour=resume]':'.tourOptions button');
 }
 function start(){
   if(root||!viewOn||modal&&!layer.querySelector('.sheetGuide'))return;
   steps=route();if(!steps.length)return;
   focusBefore=document.activeElement;
   scrolls=Array.from(document.querySelectorAll('#page .scroll,#layer .scroll'),x=>x.scrollTop);
   root=document.createElement('div');root.id='tour';
   root.innerHTML='<button type="button" id="tourRing" data-tour="locate" aria-label="退出教程并定位到高亮处"><span>去操作 ↗</span></button><section id="tourCard" role="dialog" aria-modal="true" aria-live="polite" aria-label="高亮教程"></section>';
   $('shell').appendChild(root);
   page.inert=$('header').inert=layer.inert=true;
   root.addEventListener('click',e=>{
     const b=e.target.closest('[data-tour]');if(!b)return;
     const pos=Number(b.dataset.at);
     switch(b.dataset.tour){
       case 'skip':stop();break;
       case 'locate':stop(true);break;
       case 'menu':menu();break;
       case 'jump':show(pos);break;
       case 'resume':show(index);break;
       case 'practice':answers=[];practice(0);break;
       case 'pick':answers[practiceStep]=pos;practice(practiceStep===2&&pos===1?4:practiceStep+1);break;
       case 'rethink':practice(2);break;
       case 'confirm':practice(4);break;
       case 'back':show(index-1);break;
       case 'next':show(index+1);break;
     }
   });
   show(0);
   if(root&&!frame.reduce&&frame.prefs.motion)requestAnimationFrame(()=>root?.classList.add('glide'));
 }
 window.addEventListener('resize',reflow);
 document.addEventListener('keydown',e=>{
   if(!root)return;
   e.stopImmediatePropagation();
   if(e.key==='Escape')stop();
   else if(mode==='guide'&&e.key==='ArrowRight')show(index+1);
   else if(mode==='guide'&&e.key==='ArrowLeft')show(Math.max(0,index-1));
   else if(e.key==='Tab'){
     const items=[...root.querySelectorAll('button')].filter(b=>b.getClientRects().length);
     items[(items.indexOf(document.activeElement)+items.length+(e.shiftKey?-1:1))%items.length].focus();
   }else return;
   e.preventDefault();
 },true);
 return {get active(){return !!root},start,stop,reflow};
})();

