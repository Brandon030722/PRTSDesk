'use strict';
const Chat=(()=>{
  let local=null, composing=null, deferred=false, previous=0;
  const failed=new Map();
  const reduced=()=>frame.reduce||frame.prefs.motion===0||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const here=id=>activePage==='mail'&&selection===id&&viewOn;
  function waitingFor(){
    const who=state.letters.find(m=>m.id===pending?.id)?.who;
    return frame.prefs.privacy||who==null?'另一段对话':crew[who].name;
  }
  function composer(m,c){
    const demo=link.localOnly;
    const placeholder=demo?'体验版请用上方快捷回复':pending?.id===m.id?'可以先写下一句…':'发消息给'+c.name+'…';
    return `<div class="composer">
      <textarea rows="1" maxlength="160" id="writeInput" data-letter="${m.id}" aria-label="给${esc(c.name)}发消息" placeholder="${esc(placeholder)}" ${demo?'disabled':''}>${esc(drafts.get(m.id))}</textarea>
      <small id="wordCount"></small>
      ${demo?'<small>仅本机体验</small>':!link.host?btn('apiSettings','连接接口','link',null,'soft'):idbtn('sendAPI','发送'+icon('arrow',15),null,'action small','title="回车发送，Shift + 回车换行" disabled')}
    </div>`;
  }
  function preview(m){
    if(pending?.id===m.id||local?.id===m.id)return '正在输入…';
    if(frame.prefs.privacy)return (m.custom||crew[m.who]).voice;
    if(Affection.announcing(state,m))return '有一句话，想听听你的回答。';
    return drafts.has(m.id)?'草稿 · '+drafts.get(m.id):Desk.textOf(m,state).thread.at(-1)[1]||'开始聊天';
  }
  function pane(m,{c,src,thread,kept,letterChoices}){
    const plan=!pending&&!local&&Conversation.card(state,m);
    if(plan)letterChoices=ShipView.actions(plan);
    const waiting=pending?.id===m.id;
    const scripted=local?.id===m.id&&m.branch==='ask';
    const typing=waiting||scripted;
    if(scripted&&thread.at(-1)[0]==='in')thread.pop();
    if(waiting&&m.online.length===pending.count)thread.push(['out',pending.text]);
    else if(waiting&&m.online.length>pending.count)thread.pop();
    if(src.direct&&thread[0]?.[1]==='')thread.shift();
    const intro=!src.direct?`<p class="arrival">${esc(src.intro)}</p>`:thread.length?'':`<div class="firstChat">
      <b>${link.host?'和'+esc(c.name)+'说说今天的事':'想和'+esc(c.name)+'聊两句？'}</b>
      <p>${link.host?Conversation.available(state)?'可以说「记住我喝茶只加半糖」。有了新记忆，点右上角的「记忆」就能看到。':'回车发送，Shift + 回车换行。当前不会记录长期记忆。':'自由聊天需要连接自己的接口。先写草稿也行，连接后回来再发。'}</p>
      ${link.host?'':btn('nav',state.active?'回值班台看进展':'先去值班，离线回信','home','home','pill')}
    </div>`;
    const lines=thread.map(([kind,line,shift,key])=>shift&&key!=='start'?`<p class="arrival after">第 ${shift} 班　·　${key==='end'?'有了结果':key==='later'?'上次的后续':shift===m.shift?'快交班了':'再次值班'}</p><div class="bubble in">${esc(line)}</div>`:kind==='action'?`<div class="doctorMove"><small>你的选择</small>${esc(line)}</div>`:kind==='scene'?`<p class="arrival after">${esc(line)}</p>`:`<div class="bubble ${kind}">${esc(line)}</div>`).join('');
    const retry=failed.get(m.id)||[];
    return `<div class="line paperHeader chatHeader">
      ${idbtn('profile',contactFace(m.who,'chatFace'),m.who,'faceLink','aria-label="查看干员档案"')}<div class="flexible"><h2>${esc(c.name)}</h2>${RelationshipView.summary(m.who,true)||'<div class="eyebrow ell">'+esc(c.eng||c.code)+'</div>'}</div>
      <div class="row">${btn('notebook','记忆'+(Conversation.available(state)?' '+Conversation.notes(state,m.who).length:''),'book',m.who,'pill bookLink')}${round('favoriteLetter','book',kept?'撤下收藏':'收藏这封信',m.id,kept?'now filled':'')}${m.online.length&&!waiting?round('clearOne','trash','清除这封信的续聊',m.id):''}</div>
    </div>
    <div class="scroll letterBody conversation" id="paperBody" role="log" aria-label="${esc(c.name)}的消息">
      <div class="meta"><small>${src.direct?'私聊':'第 '+m.shift+' 班'}　·　${stamp(m.stamp)}　${hhmm(m.stamp)}${src.review?'　回看':m.branch==='away'?'　助理已转交':src.side?'　现场短讯':''}</small></div>
      ${intro}${lines}${typing?'':RelationshipView.opening(m)}
      ${typing?`<div class="bubble typingReply ${reduced()?'still':''}" role="status"><i></i><i></i><i></i>${pending?.compacting?'正在整理以前的聊天…':'正在输入'}</div>`:''}
      ${retry.map((line,i)=>`<div class="failedLine"><span class="ell">暂存　${esc(line)}</span>${btn('recoverDraft','换回这句',null,i,'key')}</div>`).join('')}
    </div>
    <div class="response chatDock">
      ${letterChoices?`<div class="buttons choicesInline">${letterChoices}${!plan&&!m.branch?btn('respond','转交助理',null,'defer','pill'):''}</div>`:''}
      ${src.review?'':composer(m,c)}
      <div class="line mailEnd">${btn('backToWork',state.active?'接着工作':'回到桌边','back',null,'key')}
        <small>${src.review?'历史记录':link.localOnly?'Mac 版可连接自选接口':!link.host?'连接后可发送，草稿会留在这里':pending?waiting?'等对方回信后可继续发送':esc('正等'+waitingFor()+'回复，可先写草稿'):'回车发送　Shift + 回车换行'}</small>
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
    if(sendButton)sendButton.disabled=!!pending||!!local||!t.value.trim();
  }
  function bind(){
    const t=$('writeInput');
    if(t){
      if(t!==document.activeElement&&t.value)t.setSelectionRange(t.value.length,t.value.length);
      edit(t);
    }
    document.querySelectorAll('.chatDock [data-do=respond]').forEach(b=>b.disabled=pending?.id===selection||local?.id===selection);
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
      if(sendButton)sendButton.disabled=!!pending||!!local||!$('writeInput').value.trim();
      const hint=document.querySelector('.chatDock .mailEnd small');
      if(hint&&link.host&&!pending)hint.textContent='回车发送　Shift + 回车换行';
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
  function respond(value){
    const m=query();
    if(!m||pending?.id===m.id||local?.id===m.id)return false;
    if(value==='ask'&&!reduced()){
      const ticket=local={id:m.id};
      setTimeout(()=>{if(local===ticket){local=null;refresh(m.id)}},760);
    }
    return true;
  }
  function submit(){
    const m=query(),t=$('writeInput'),text=t?.value.trim();
    if(modal||composing||!text||!m||+t.dataset.letter!==m.id||link.localOnly||m.custom?.review)return;
    if(!link.host){toast('草稿已留在这里。点「连接接口」设置好再发送。');return}
    if(pending||local){toast('还在等回复，草稿已保留。');return}
    clearTimeout(tipTimer);$('tip').classList.remove('up');
    const requestID=crypto.randomUUID();
    pending={id:m.id,requestID,text,count:m.online.length,when:performance.now()};
    drafts.delete(m.id);
    refresh(m.id,true);
    $('writeInput')?.focus({preventScroll:true});
    post('apiSend',{id:m.id,value:text,host:link.host,model:link.model,state:mailState(m),requestID});
  }
  function result(data){
    if(!data.requestID||pending?.requestID!==data.requestID)return;
    if(data.kind==='compressing'){pending.compacting=true;refresh(pending.id,false,false);return}
    const old=pending,id=old.id;
    function finish(){
      if(pending!==old)return;
      pending=null;
      if(!data.ok){
        if(drafts.get(id))failed.set(id,[...(failed.get(id)||[]),old.text]);else drafts.set(id,old.text);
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
  return {waitingFor,pane,preview,edit,bind,submit,result,recover,respond,deferRender};
})();
