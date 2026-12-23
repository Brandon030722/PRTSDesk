'use strict';
// The paper journal only quotes local fiction. Personal notes and work titles belong to the private log.
const Binder=(()=>{
  let volumes=[],at=0,draft=[],ready=false,turn=0;
  const ribbon=[['pin','物件夹','手记里选一件交班物，留在办公室。'],['users','第二把椅子','两位同事会一起出现，往来只记进展。'],['signal','短波台','从桌边选一位常联系的干员约下封信。'],['pin','第二个陈列位','桌边可以同时留下两件交班物。'],['book','七班一页','每七次交班选一至三件小事装订，可单独导出。']];
  const group=()=>volumes[at]||[];
  const endID=()=>group().at(-1)?.id;
  const saved=()=>state.booklets[endID()]||[];
  const same=()=>saved().join('|')===draft.join('|');
  const key=i=>'第 '+String(i+1).padStart(2,'0')+' 页';
  const full=()=>state.total>=43200&&volumes.length;
  function setup(i){
    at=Desk.clip(i,0,Math.max(0,volumes.length-1));
    draft=[...saved()];ready=!!draft.length;
  }
  function open(){
    volumes=Desk.volumes(state);setup(volumes.length-1);openSheet('binder');
  }
  function keepsakes(){
    const n=state.total/60;
    const next=milestones.findIndex(m=>n<m[0]);
    const row=(item,i)=>{
      const [logo,title,text]=ribbon[i],unlock=n>=item[0];
      const note=unlock?'已添置':item[0]<60?item[0]+' 分钟':item[0]%60?item[0]+' 分钟':item[0]/60+' 小时';
      return `<div class="shelfRow ${unlock?'owned':''}">
        <span class="shelfSymbol">${icon(logo,20)}</span><div><b>${title}</b><small>${text}</small></div><span>${note}</span></div>`;
    };
    const more=state.history.filter(r=>r.elapsed>=60).length%7;
    return ['办公室里的变化',`<div class="shelfHead"><div class="eyebrow">累计专注</div>
      <h2>${spanTime(state.total)}</h2>
      <p>${next!==-1?'再专注 '+Math.ceil(milestones[next][0]-n)+' 分钟，添置'+ribbon[next][1]+'。':full()?'装订夹里已有 '+volumes.length+' 页可整理。':'已有 '+more+' 次交班，再交班 '+(7-more)+' 次，可以装订第一页。'}</p></div>
      <div class="shelfRows">${milestones.map(row).join('')}</div>
      ${full()?btn('browse','打开周记装订夹','book',undefined,'action small'):'<small>按实际专注时间记。休息、看信、退出后离开的时间都不会额外计入。</small>'}`,'wideSheet shelfSheet'];
  }
  function sheet(){
    if(!full())return keepsakes();
    const g=group();
    const choices=g.map(x=>{
      const on=draft.includes(x.id);
      return idbtn('bindOne',`<div class="number">${aNumber(x.id)}</div>
       <div class="flexible"><span>${stamp(x.started)}　·　${esc(x.kept)}</span><small class="ell">${esc(x.result)}</small></div>
       ${icon(on?'check':'circle',17)}`,x.id,'toBind '+(on?'chosen':''),'aria-pressed="'+on+'"');
    }).join('');
    const time=g.reduce((acc,a)=>acc+a.elapsed,0);
    const notes=g.filter(x=>draft.includes(x.id)).map(x=>`<div class="printed"><span>${hhmm(x.started)}</span><div>
      <h3>${esc(x.kept)}</h3><p>${esc(x.result)}</p></div></div>`).join('');
    const disabled=flag=>flag?'disabled':'';
    const page=`<div class="bound" id="bound" tabindex="0" aria-label="装订页。左右拖动可翻页">
      <div class="metal"><i></i><i></i><i></i></div>
      <div class="printedHead">
        <div><small>办公室周记　·　${key(at)}</small><h2>${stamp(g[0].started)}${Desk.day(g[0].started)===Desk.day(g.at(-1).started)?'':' — '+stamp(g.at(-1).started)}</h2></div>
        <div class="seal">PRTS</div>
      </div>
      <div class="printedRows">${notes||'<p>左侧选一到三件想留下的小事。</p>'}</div>
      <div class="line printedFoot"><small>七次交班　·　${spanTime(time)}</small>${signature}</div>
    </div>`;
    const arrows=`<div class="line bookHead">
      <div class="gap">${idbtn('turnBook',icon('back',16),-1,'round',disabled(at<=0)+' aria-label="前一页"')}
      <span>${at+1} / ${volumes.length}</span>${idbtn('turnBook',icon('next',16),1,'round',disabled(at>=volumes.length-1)+' aria-label="后一页"')}</div>
      <small>${ready?'左右翻页，或使用键盘方向键。':'选一到三件小事，按交班顺序排版。'}</small></div>`;
    const edit=(!ready?`<div class="slips">${choices}</div>`:'');
    const exportable=ready&&same()&&saved().length&&!link.localOnly;
    return ['周记装订夹',arrows+`<div class="binderLayout ${ready?'preview':''}">${edit}${page}</div>
      <div class="line bookControls">
       ${ready?btn('editBook','重新选取','edit',undefined,'soft'):btn('bookReset',saved().length?'恢复已保存':'清空选择',null,undefined,'key')}
       <div class="gap">
       ${ready?exportable?btn('exportBook','导出这一页','download',endID(),'action small'):'<small>已保留在这次体验里</small>':idbtn('bindDone',icon('book',17)+'装订这页　'+draft.length+'/3',undefined,'action small',disabled(!draft.length))}
       </div>
      </div>`,'albumSheet'];
  }
  function turnBy(dir){
    if(!same()){toast('这页改过了，先装订或恢复原来的选择。');return}
    if(at+dir<0||at+dir>=volumes.length)return;
    turn=dir;setup(at+dir);renderSheet(false);flip();
  }
  function flip(){
    if(!Flow.still)$('bound')?.animate([{transform:'perspective(880px) rotateY('+(-turn*49)+'deg) translateZ(-10px)',opacity:.45,filter:'brightness(.78)'},{transform:'none',opacity:1,filter:'brightness(1)'}],{easing:'cubic-bezier(.2,.8,.27,1)',duration:380});
    $('bound')?.focus({preventScroll:true});
  }
  function action(kind,id){
    if(kind==='shelf')openSheet('changes');
    if(kind==='binder'||kind==='browse')open();
    if(kind==='bindOne'){
      if(draft.includes(id))draft=draft.filter(i=>i!==id);
      else {if(draft.length>=3){toast('最多可选三件，先点一下想换掉的那件。');return}draft.push(id);draft.sort((a,b)=>a-b)}
      renderSheet(false);Flow.transition($('bound')?.querySelector('.printedRows'),'row',165);
    }
    if(kind==='bookReset'){setup(at);if(ready)ready=false;renderSheet(false)}
    if(kind==='bindDone'&&draft.length){
      $('tip').classList.remove('up');ready=true;turn=1;send('album',endID(),draft);renderSheet(false);flip();
    }
    if(kind==='editBook'){ready=false;renderSheet(false);Flow.transition(layer.querySelector('.slips'),'row')}
    if(kind==='turnBook')turnBy(id);
    if(kind==='exportBook'&&same()&&saved().length)post('exportBook',{id:endID()});
  }
  function bind(){
    const node=$('bound');if(!node)return;
    let pt=null,dx=0;
    node.onkeydown=e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();turnBy(e.key==='ArrowLeft'?-1:1)
      }
    };
    node.onpointerdown=e=>{
      if(e.button||pt)return;pt={id:e.pointerId,x:e.clientX};dx=0;
      node.setPointerCapture(e.pointerId);node.style.transition='none';
    };
    node.onpointermove=e=>{
      if(e.pointerId!==pt?.id)return;dx=e.clientX-pt.x;
      if(!Flow.still)node.style.transform='perspective(850px) rotateY('+Desk.clip(dx*.21,-38,38)+'deg)';
    };
    node.onpointerup=node.onlostpointercapture=node.onpointercancel=e=>{
      if(e.pointerId!==pt?.id)return;pt=null;
      node.style.transition='';node.style.transform='';if(Math.abs(dx)>52&&e.type==='pointerup')turnBy(dx<0?1:-1);
    };
  }
  return {action,sheet,keepsakes,bind};
})();

// Keep the number of mounted rows small even after years of use. Search runs on the full, local archive.
const Folio=(()=>{
  const size=40,positions={mail:0,log:0},terms={mail:'',log:''};
  const match=(type,x)=>{
    const text=terms[type].trim().toLowerCase();if(!text)return true;
    const words=type==='mail'?[
      sender(x),crew[x.who].eng,...crew[x.who].alias,
      ...state.letters.filter(l=>l.who===x.who).flatMap(l=>[drafts.get(l.id),stamp(l.stamp),...Desk.textOf(l,state).thread.map(a=>a[1])])
    ]:[x.label,x.kept,x.note,jobs[x.task],x.result,'第'+x.id+'班',stamp(x.started)];
    return words.some(value=>value&&value.toLowerCase().includes(text));
  };
  function matching(kind){
    if(kind==='log'){
      const items=state.history;
      return terms.log?items.filter(x=>match('log',x)):items;
    }
    const seen=new Set(),merged=[];
    for(const m of state.letters){
      if(seen.has(m.who))continue;
      seen.add(m.who);
      const primary=primaryMail(m.who);
      if(primary)merged.push(primary);
    }
    let items=merged;
    if(subList)items=items.filter(m=>peerKept(m.who));
    return terms.mail?items.filter(x=>match('mail',x)):items;
  }
  function link(kind,id){
    const items=matching(kind),n=items.findIndex(x=>x.id===id);
    if(n<0){reset(kind);positions[kind]=Math.max(0,Math.floor(matching(kind).findIndex(x=>x.id===id)/size))}
    else positions[kind]=Math.floor(n/size);
  }
  function reset(kind){positions[kind]=0;terms[kind]=''}
  function search(kind){
    const q=kind==='log'?'查工作、手记或物件':'查干员、正文或草稿';
    const count=kind==='log'?state.history.length:state.letters.length;
    if(kind==='log'&&count<6&&!terms[kind])return kind==='log'?lines('交班记录','<small>'+count+' 班</small>'):'';
    return `<div class="field recordsFind">${icon('search',16)}<input type="search" id="${kind}Find" maxlength="60" value="${esc(terms[kind])}" placeholder="${q}" aria-label="${q}"></div>`;
  }
  function row(kind,x) {
    if(kind==='log')return idbtn('selectLog',`<div class="line"><b class="ell">${esc(x.label||jobs[x.task])}</b><small>${spanTime(x.elapsed)}</small></div><span class="ell">${stamp(x.started)}　${hhmm(x.started)} · ${esc(x.kept)}</span>`,x.id,'inboxRow '+(x.id===logId?'activeRow':''));
    const c=crew[x.who],all=peerLetters(x.who),latest=all.at(-1)||x;
    const caption=all.length>1?all.length+' 段':latest.custom?.direct?(latest.online.length?'私聊':'新对话'):latest.custom?.review?'回看':latest.branch==='away'?'留言':latest.branch?'已回复':'来信';
    const today=Desk.day(latest.stamp)===Desk.day(frame.now),when=today?hhmm(latest.stamp):stamp(latest.stamp);
    const activeWho=query()?.who===x.who;
    return idbtn('read',`${contactFace(x.who)}<span class="line"><b>${peerUnread(x.who)?'<i class="pip"></i> ':''}${esc(c.name)}</b><small>${caption} · ${when}</small></span>
    <span class="ell">${esc(Chat.preview(latest))}</span>`,x.id,'inboxRow faceRow '+(activeWho?'activeRow':''));
  }
  const getLabel=(kind,items)=>{
    if(terms[kind].trim())return '没有匹配的记录。';
    if(kind==='log')return '交班后，会多一页手记。';
    return subList?'点信件右上角的书签收藏。':'值班时收到的信都留在这里。';
  };
  function rows(kind){
    const items=matching(kind),pages=Math.max(1,Math.ceil(items.length/size));
    const p=positions[kind]=Desk.clip(positions[kind],0,pages-1);
    const welcome=kind==='mail'&&(!state.letters.some(m=>m.who===0)||!selection)&&!subList&&!terms[kind]&&p===0?idbtn('read',`${contactFace(0)}<span class="line"><b>阿米娅</b>${tagMark('助理席')}</span><span class="ell">办公室 · 留给博士的短笺</span>`,0,'inboxRow faceRow '+(!selection?'activeRow':'')):'';
    const nav=pages>1?`<div class="line pageCount" id="${kind}Nav">
      ${idbtn(kind+'Page',icon('back',15),-1,'round','aria-label="上一页"'+(p===0?' disabled':''))}
      <span>${p+1} / ${pages}　·　${items.length} ${kind==='mail'?'段':'班'}</span>
      ${idbtn(kind+'Page',icon('next',15),1,'round','aria-label="下一页"'+(p===pages-1?' disabled':''))}</div>`:'';
    return `<div class="scroll listBox">${welcome}${items.slice(p*size,p*size+size).map(x=>row(kind,x)).join('')||'<p class="emptyList">'+getLabel(kind,items)+'</p>'}</div>${nav}`;
  }
  const render=kind=>search(kind)+`<div class="records" id="${kind}Rows">${rows(kind)}</div>`;
  function refresh(kind){
    const list=$(kind+'Rows');
    if(!list)return;
    list.innerHTML=rows(kind);
    if(kind==='mail'){
      const pane=page.querySelector('.readingPane');
      if(!visibleMail()||pane.querySelector('.mailPrompt')){
        pane.innerHTML=mailPane(query());Chat.bind();$('paperBody')?.scrollTo(0,99999);
        if(visibleMail())readIfNeeded();
      }
    }
    Flow.transition(list.querySelector('.listBox'),'row',155);
  }
  function turn(kind,dir){
    positions[kind]+=dir;refresh(kind);
    $(kind+'Nav')?.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  document.addEventListener('input',e=>{
    const kind=({mailFind:'mail',logFind:'log'})[e.target.id];if(!kind)return;
    terms[kind]=e.target.value;positions[kind]=0;refresh(kind);
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    const kind=({mailFind:'mail',logFind:'log'})[e.target.id];if(!kind)return;
    if(e.key==='Enter'){e.preventDefault();$(kind+'Rows').querySelector('.inboxRow')?.click()}
    if(e.key==='Escape'&&e.target.value){e.preventDefault();e.stopImmediatePropagation();e.target.value='';reset(kind);refresh(kind)}
  },true);
  function visibleMail(){
    const who=query()?.who;
    if(terms.mail.trim())return matching('mail').slice(positions.mail*size,(positions.mail+1)*size).some(m=>m.id===selection||m.who===who);
    if(subList&&!state.keep.length)return false;
    return true;
  }
  return {link,turn,reset,render,visibleMail,hasMail:()=>matching('mail').length>0};

})();
