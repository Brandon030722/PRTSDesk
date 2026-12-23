'use strict';
const Chat=(()=>{
  let local=null, composing=null, deferred=false, previous=0;
  const failed=new Map(), imageDrafts=new Map();
  const hasDraft=id=>drafts.has(id)||imageDrafts.has(id);
  const canAttachImage=()=>viewOn&&activePage==='mail'&&!modal&&!link.localOnly&&!!query()&&!query().custom?.review;
  const reduced=()=>frame.reduce||frame.prefs.motion===0||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const here=id=>activePage==='mail'&&selection===id&&viewOn;
  function waitingFor(){
    const who=state.letters.find(m=>m.id===pending?.id)?.who;
    return frame.prefs.privacy||who==null?'另一段对话':crew[who].name;
  }
  function attachImage(item){
    if(!canAttachImage()||!item?.token)return;
    const m=query(),old=imageDrafts.get(m.id);
    if(old&&old.token!==item.token)post('discardImage',{value:old.token});
    imageDrafts.set(m.id,item);
    refresh(m.id,true,false);
    $('writeInput')?.focus({preventScroll:true});
  }
  function removeImage(id=selection){
    const old=imageDrafts.get(id);if(!old)return;
    post('discardImage',{value:old.token});
    imageDrafts.delete(id);
    refresh(id,false,false);
  }
  function stageFile(file){
    if(!file||!file.type.startsWith('image/'))return;
    if(file.size>24*1024*1024){toast('图片体积过大，请换一张小一点的图片。');return}
    const reader=new FileReader();
    reader.onload=()=>{
      const s=String(reader.result||''),cut=s.indexOf(',');
      if(cut>0)post('stageImage',{value:s.slice(cut+1)});
    };
    reader.readAsDataURL(file);
  }
  function composer(m,c){
    const demo=link.localOnly,att=imageDrafts.get(m.id);
    const placeholder=demo?'体验版请用上方快捷回复':pending?.id===m.id?'可以先写下一句…':att?'给图片配一句话，或直接发送…':'发消息给'+c.name+'…';
    return `${att?`<div class="attachStrip"><div class="attachChip"><img src="${esc(att.preview)}" alt="待发送图片"><span><b>已选图片</b><small>${att.w} × ${att.h}</small></span>${idbtn('removeImage',icon('close',13),m.id,'round tiny','aria-label="移除附图" title="移除附图"')}</div></div>`:''}
    <div class="composer">
      ${demo?'':idbtn('pickImage',icon('image',17),null,'toolIcon'+(att?' active':''),'title="添加图片（支持 ⌘V 粘贴或拖入）" aria-label="添加图片"')}
      ${demo||!link.host?'':idbtn('imagineAPI',icon('spark',17),null,'toolIcon'+(link.imageModel?' ready':''),'title="'+(link.imageModel?'生图（'+esc(link.imageModel)+'）':'生图（需在设置中填写生图模型）')+'" aria-label="生成图片"')}
      <textarea rows="1" maxlength="160" id="writeInput" data-letter="${m.id}" aria-label="给${esc(c.name)}发消息" placeholder="${esc(placeholder)}" ${demo?'disabled':''}>${esc(drafts.get(m.id))}</textarea>
      <small id="wordCount"></small>
      ${demo?'<small>仅本机体验</small>':!link.host?btn('apiSettings','连接接口','link',null,'soft'):idbtn('sendAPI','发送'+icon('arrow',15),null,'action small','title="回车发送，Shift + 回车换行" disabled')}
    </div>`;
  }
  function preview(m){
    if(pending?.id===m.id||local?.id===m.id)return pending?.mode==='imagine'?'正在画图…':'正在输入…';
    if(frame.prefs.privacy)return (m.custom||crew[m.who]).voice||(m.custom?.direct?'私聊':'');
    if(Affection.announcing(state,m))return '有一句话，想听听你的回答。';
    if(drafts.has(m.id))return '草稿 · '+(imageDrafts.has(m.id)?'[图片] ':'')+drafts.get(m.id);
    if(imageDrafts.has(m.id))return '草稿 · [图片]';
    const last=Desk.textOf(m,state).thread.at(-1);
    return (last?.[4]?'[图片] ':'')+(last?.[1]||'开始聊天');
  }
  function renderBubbleMedia(media){
    if(!media)return '';
    if(frame.prefs.privacy)return '<span class="imgHidden">已隐藏图片（隐私模式）</span>';
    const ratio=media.w&&media.h?`style="aspect-ratio:${media.w}/${media.h}"`:'';
    if(media.preview)return `<div class="chatImgBtn pendingImg"><img src="${esc(media.preview)}" ${ratio} alt="待发送图片"></div>`;
    return `<button type="button" class="chatImgBtn" data-do="viewImage" data-v="${esc(media.id)}" aria-label="查看大图"><img src="prts-media://img/${esc(media.id)}" ${ratio} alt="聊天图片"></button>`;
  }
  function renderEpisodeLines(item,thread,isLast){
    return thread.map(([kind,line,shift,key,media])=>{
      if(shift&&key!=='start')return `<p class="arrival after">第 ${shift} 班　·　${key==='end'?'有了结果':key==='later'?'上次的后续':shift===item.shift?'快交班了':'再次值班'}</p><div class="bubble in">${esc(line)}</div>`;
      if(kind==='action')return `<div class="doctorMove"><small>你的选择</small>${esc(line)}</div>`;
      if(kind==='scene')return `<p class="arrival after">${esc(line)}</p>`;
      const pic=renderBubbleMedia(media);
      const caption=pic&&line==='（发来一张图片）'?'':esc(line);
      return `<div class="bubble ${kind}${pic?' hasImg':''}"${kind==='net'?' data-mail="'+item.id+'"':''}>${pic}${caption?`<span>${caption}</span>`:''}</div>`;
    }).join('');
  }
  function pane(m,{c,src,chain,actionMail,kept,letterChoices}){
    const targetMail=actionMail||m;
    const plan=Conversation.card(state,targetMail);
    if(plan)letterChoices=ShipView.actions(plan);
    const waiting=pending?.id===m.id;
    const scripted=local?.id===targetMail.id&&targetMail.branch==='ask';
    const typing=waiting||scripted;
    const episodes=chain?.length?chain:[m];
    const totalOnline=episodes.reduce((n,l)=>n+l.online.length,0);
    const digest=state.dialogue?.digests?.['chat'+m.who]||state.dialogue?.digests?.['mail'+m.id];
    const sections=episodes.map((ep,idx)=>{
      const isLast=idx===episodes.length-1;
      const shownEp=waiting&&ep.id===m.id&&ep.online.length>pending.count?{...ep,online:ep.online.slice(0,pending.count)}:ep;
      const info=Desk.textOf(shownEp,state);
      const th=info.thread;
      if(scripted&&ep.id===targetMail.id&&th.at(-1)?.[0]==='in')th.pop();
      if(waiting&&ep.id===m.id)th.push(['out',pending.text,null,null,pending.image?{preview:pending.image.preview,w:pending.image.w,h:pending.image.h}:undefined]);
      if(info.src.direct&&th[0]?.[1]==='')th.shift();
      const divider=`<div class="meta${idx?' episodeGap':''}"><small>${info.src.direct?'私聊':'第 '+ep.shift+' 班'}　·　${stamp(ep.stamp)}　${hhmm(ep.stamp)}${info.src.review?'　回看':ep.branch==='away'?'　助理已转交':info.src.side?'　现场短讯':''}</small></div>`;
      const intro=!info.src.direct?`<p class="arrival">${esc(info.src.intro)}</p>`:(episodes.length>1||th.length)?'':`<div class="firstChat">
        <b>${link.host?'和'+esc(c.name)+'说说今天的事':'想和'+esc(c.name)+'聊两句？'}</b>
        <p>${link.host?Conversation.available(state)?'可以说「记住我喝茶只加半糖」，也可以点左下角发图让对方读图'+(link.imageModel?'；聊到拍照看图时对方也会直接发图过来':'')+'。':'回车发送，Shift + 回车换行，支持粘贴或拖入图片。当前不会记录长期记忆。':'自由聊天需要连接自己的接口。先写草稿也行，连接后回来再发。'}</p>
        ${link.host?'':btn('nav',state.active?'回值班台看进展':'先去值班，离线回信','home','home','pill')}
      </div>`;
      return divider+intro+renderEpisodeLines(ep,th,isLast);
    }).join('');
    const retry=failed.get(m.id)||[];
    const canCompress=link.host&&!link.localOnly&&!frame.prefs.privacy&&totalOnline>=8&&!waiting&&!link.busy;
    return `<div class="line paperHeader chatHeader">
      ${idbtn('profile',contactFace(m.who,'chatFace'),m.who,'faceLink','aria-label="查看干员档案"')}<div class="flexible"><h2>${esc(c.name)}</h2>${RelationshipView.summary(m.who,true)||'<div class="eyebrow ell">'+esc(c.eng||c.code)+'</div>'}</div>
      <div class="row">${btn('notebook','记忆'+(Conversation.available(state)?' '+Conversation.notes(state,m.who).length:''),'book',m.who,'pill bookLink')}${canCompress?round('compressChat','archive','统一压缩较早对话上下文',m.id):''}${round('favoriteLetter','book',kept?'撤下收藏':'收藏这段对话',m.id,kept?'now filled':'')}${totalOnline&&!waiting?round('clearOne','trash','清除与这位干员的续聊',m.id):''}</div>
    </div>
    <div class="scroll letterBody conversation" id="paperBody" role="log" aria-label="${esc(c.name)}的消息">
      ${digest&&!frame.prefs.privacy?`<div class="digestBanner"><small>已统一压缩较早 ${digest.ids?.length||0} 轮对话上下文 · 原文完整保留</small></div>`:''}
      ${sections}${typing?'':RelationshipView.opening(targetMail)}
      ${typing?`<div class="bubble typingReply ${reduced()?'still':''}" role="status"><i></i><i></i><i></i>${pending?.imagining?'正在发送图片…':pending?.mode==='imagine'?'正在绘制图片…':pending?.compacting?'正在整理以前的聊天…':'正在输入'}</div>`:''}
      ${retry.map((line,i)=>`<div class="failedLine"><span class="ell">暂存　${esc(line)}</span>${btn('recoverDraft','换回这句',null,i,'key')}</div>`).join('')}
    </div>
    <div class="response chatDock">
      ${letterChoices?`<div class="buttons choicesInline">${letterChoices}${!plan&&!targetMail.branch&&targetMail.shift===state.active?.id?idbtn('respond','转交助理','defer','pill','data-mail="'+targetMail.id+'"'):''}</div>`:''}
      ${src.review?'':composer(m,c)}
      <div class="line mailEnd">${btn('backToWork',state.active?'接着工作':'回到桌边','back',null,'key')}
        <small>${src.review?'历史记录':link.localOnly?'Mac 版可连接自选接口':!link.host?'连接后可发送，草稿会留在这里':pending?waiting?(pending.imagining?'正在拍照片并发送…':pending.mode==='imagine'?'正在生成图片，请稍候…':'等对方回信后可继续发送'):esc('正等'+waitingFor()+'回复，可先写草稿'):'回车发送 · ⌘V 贴图 · Shift + 回车换行'}</small>
      </div>
    </div>`;
  }
  function edit(t){
    const id=Number(t.dataset.letter);
    if(t.value)drafts.set(id,t.value);else drafts.delete(id);
    const row=page.querySelector('.inboxRow[data-do=read][data-v="'+id+'"] .ell');
    if(row&&query()?.id===id)row.textContent=preview(query());
    const box=$('paperBody'), near=box.scrollHeight-box.clientHeight-box.scrollTop<27;
    t.style.height='auto';t.style.height=Math.min(76,t.scrollHeight)+'px';
    if(near)box.scrollTop=box.scrollHeight;
    $('wordCount').textContent=t.value.length>=120?t.value.length+'/160':'';
    const sendButton=document.querySelector('[data-do=sendAPI]');
    if(sendButton)sendButton.disabled=!!pending||!!local||(!t.value.trim()&&!imageDrafts.has(id));
  }
  function bind(){
    const t=$('writeInput');
    if(t){
      if(t!==document.activeElement&&t.value)t.setSelectionRange(t.value.length,t.value.length);
      edit(t);
    }
    document.querySelectorAll('.chatDock [data-do=respond]').forEach(b=>b.disabled=pending?.id===selection||local?.id===selection);
    document.querySelectorAll('.chatDock [data-do=planNow]').forEach(b=>b.disabled=!!pending||!!local);
    if(previous!==selection)$('paperBody')?.scrollTo(0,99999);
    previous=selection;
  }
  function refresh(id,force=false,animate=true){
    if(!viewOn||activePage!=='mail')return;
    const box=$('paperBody');
    const follow=here(id)&&box&&(force||box.scrollHeight-box.clientHeight-box.scrollTop<52);
    if(!here(id)){
      const row=document.querySelector(`.inboxRow[data-do=read][data-v="${id}"] .ell`);
      const m=state.letters.find(x=>x.id===id);
      if(m&&row)row.textContent=preview(m);
      const sendButton=document.querySelector('[data-do=sendAPI]');
      if(sendButton)sendButton.disabled=!!pending||!!local||(!$('writeInput').value.trim()&&!imageDrafts.has(selection));
      document.querySelectorAll('.chatDock [data-do=planNow]').forEach(b=>b.disabled=!!pending||!!local);
      const hint=document.querySelector('.chatDock .mailEnd small');
      if(hint&&sendButton&&link.host&&!pending)hint.textContent='回车发送 · ⌘V 贴图 · Shift + 回车换行';
      return;
    }
    render(false);
    if(follow&&!composing){
      const b=$('paperBody');
      const last=b?.lastElementChild;
      if(!b)return;
      if(last?.matches('.bubble.net')&&last.offsetHeight>b.clientHeight-24){
        b.scrollTop+=last.getBoundingClientRect().top-b.getBoundingClientRect().top-12;
      }else b?.scrollTo(0,b.scrollHeight);
      if(animate)Flow.transition(last,'message',235);
    }
  }
  function respond(value,targetID=selection){
    const m=state.letters.find(x=>x.id===targetID)||query();
    if(!m||pending?.id===selection||local?.id===m.id)return false;
    if(value==='ask'&&!reduced()){
      const ticket=local={id:m.id};
      setTimeout(()=>{if(local===ticket){local=null;refresh(selection)}},760);
    }
    return true;
  }
  function submit(){
    const m=query(),t=$('writeInput'),raw=t?.value.trim()||'',att=m&&imageDrafts.get(m.id);
    if(modal||composing||(!raw&&!att)||!m||+t.dataset.letter!==m.id||link.localOnly||m.custom?.review)return;
    if(!link.host){toast('草稿已留在这里。点「连接接口」设置好再发送。');return}
    if(pending||local){toast('还在等回复，草稿已保留。');return}
    clearTimeout(tipTimer);$('tip').classList.remove('up');
    const requestID=crypto.randomUUID(),text=raw||'（发来一张图片）';
    pending={id:m.id,requestID,text,raw,image:att||null,mode:'chat',count:m.online.length,when:performance.now()};
    drafts.delete(m.id);
    imageDrafts.delete(m.id);
    refresh(m.id,true);
    $('writeInput')?.focus({preventScroll:true});
    post('apiSend',{id:m.id,value:text,imageToken:att?.token||'',host:link.host,model:link.model,state:mailState(m),requestID});
  }
  function imagine(){
    const m=query(),t=$('writeInput'),text=t?.value.trim()||'',att=m&&imageDrafts.get(m.id);
    if(modal||composing||!m||!t||+t.dataset.letter!==m.id||link.localOnly||m.custom?.review)return;
    if(!link.host){toast('请先连接自选接口。');return}
    if(!link.imageModel){toast('请先在「设置 → 自选接口」填写生图模型（如 qwen-image / gpt-image-1）。');return}
    if(!text){toast('请先写一句画面描述再点画图（如：罗德岛甲板的星空）。');t.focus({preventScroll:true});return}
    if(pending||local){toast('还在等回复，草稿已保留。');return}
    clearTimeout(tipTimer);$('tip').classList.remove('up');
    const requestID=crypto.randomUUID();
    pending={id:m.id,requestID,text,raw:text,image:att||null,mode:'imagine',count:m.online.length,when:performance.now()};
    drafts.delete(m.id);
    imageDrafts.delete(m.id);
    refresh(m.id,true);
    $('writeInput')?.focus({preventScroll:true});
    post('apiImagine',{id:m.id,value:text,imageToken:att?.token||'',host:link.host,imageModel:link.imageModel,state:mailState(m),requestID});
  }
  function result(data){
    if(!data.requestID||pending?.requestID!==data.requestID)return;
    if(data.kind==='compressing'){pending.compacting=true;refresh(pending.id,false,false);return}
    if(data.kind==='imagining'){pending.imagining=true;refresh(pending.id,false,false);return}
    const old=pending,id=old.id;
    function finish(){
      if(pending!==old)return;
      pending=null;
      if(!data.ok){
        if(old.raw){
          if(drafts.get(id))failed.set(id,[...(failed.get(id)||[]),old.raw]);else drafts.set(id,old.raw);
        }
        if(old.image&&!imageDrafts.has(id))imageDrafts.set(id,old.image);
      }
      refresh(id,false,!!data.ok);
    }
    const left=780-(performance.now()-old.when);
    if(data.ok&&here(id)&&left>0&&!reduced())setTimeout(finish,left);
    else finish();
  }
  function recover(index){
    const t=$('writeInput'),lines=failed.get(selection),line=lines?.[index];
    if(!line||!t)return;
    if(t.value)lines[index]=t.value;else lines.splice(index,1);
    if(!lines.length)failed.delete(selection);
    drafts.set(selection,line);refresh(selection,true,false);$('writeInput').focus();
  }
  document.addEventListener('paste',e=>{
    if(e.target?.id!=='writeInput'||!canAttachImage())return;
    const text=e.clipboardData?.getData('text/plain')?.trim();
    const img=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));
    if(img&&!text){e.preventDefault();stageFile(img)}
  });
  document.addEventListener('dragover',e=>{
    const pane=e.target?.closest?.('.readingPane');
    if(!pane||!canAttachImage())return;
    e.preventDefault();
    pane.classList.add('dropActive');
  });
  document.addEventListener('dragleave',e=>{
    const pane=e.target?.closest?.('.readingPane');
    if(pane&&!pane.contains(e.relatedTarget))pane.classList.remove('dropActive');
  });
  document.addEventListener('drop',e=>{
    const pane=e.target?.closest?.('.readingPane');
    if(!pane)return;
    pane.classList.remove('dropActive');
    if(!canAttachImage())return;
    e.preventDefault();
    const img=[...(e.dataTransfer?.files||[])].find(f=>f.type.startsWith('image/'));
    if(img)stageFile(img);
  });
  document.addEventListener('compositionstart',e=>{if(e.target.id==='writeInput')composing=e.target});
  document.addEventListener('compositionend',e=>{
    if(e.target!==composing)return;
    composing=null;
    if(deferred){deferred=false;setTimeout(()=>{if(e.target.isConnected){edit(e.target);refresh(selection)}},0)}
  });
  function deferRender(){
    if(!composing?.isConnected||Number(composing.dataset.letter)!==selection){composing=null;return false}
    deferred=true;return true;
  }
  return {waitingFor,hasDraft,canAttachImage,attachImage,removeImage,pane,preview,edit,bind,submit,imagine,result,recover,respond,deferRender};
})();
