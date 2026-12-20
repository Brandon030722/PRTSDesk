'use strict';
function keepsakes(){
  const a=state.active, report=!!state.report, note=a?.bookmark||state.sticky, next=state.reminder||a?.echo;
  const items=state.pinned.map(id=>state.history.find(a=>a.id===id)).filter(Boolean);
  const buttons=items.map(rec=>btn('souvenir',rec.kept,'pin',rec.id,'pill')).join('');
  return `<div class="keptRow">
    ${note&&!report?idbtn('sticky',icon('edit',14)+'<span class="ell">'+esc(note)+'</span>',null,'pill notePin','title="上班前写给自己"'):''}
    ${buttons}
    ${state.total>=10800?round('radioLine','signal','向常联系干员收信'):''}
  </div>`;
}
function objects() {
  const item=(name,label,x,y,radius)=>`<button class="object" data-do="${name}" aria-label="${esc(label)}" data-x="${x}" data-y="${y}" style="--hit:${radius}px"><span class="orbit"><i></i></span><span class="caption">${esc(label)}</span></button>`;
  const sc=state.active,br=state.rest,report=state.report;
  const place=sc?'舰内进展':br?'看看来信':report?'交班物':'本班事务';
  return `<div class="objects" aria-label="办公室物件">${item('scene','切换光线',.193,.355,78)}
     ${item('takeTea','和阿米娅喝杯茶',.445,.568,78)}
     ${item('objectLog',place,.336,.601,78)}
     ${item('deskNote','翻开手记',.482,.652,43)}
   </div>`;
}
function positionItems(){
  if(!page.querySelector('.objects'))return;
  const stage=$('shell').getBoundingClientRect(),p=page.getBoundingClientRect();
  const bgw=Math.max(stage.width,stage.height*1.60),bgh=bgw/1.60;
  const high=page.querySelector('.greeting')?.getBoundingClientRect().top||Infinity;
  const min=page.querySelector('.console')?.getBoundingClientRect().left||Infinity;
  page.querySelectorAll('.object').forEach(button=>{
    const x=Number(button.dataset.x)*bgw+(stage.width-bgw)*.5;
    const y=Number(button.dataset.y)*bgh+(stage.height-bgh)*.5;
    button.style.left=x+'px';button.style.top=(y-p.top)+'px';
    button.hidden=x<26 || x>min-29 || y>high-8 || y<p.top+86;
  });
}
function touchScene(t){
  const a=state.active;
  if(t==='takeTea'){
    if(a){
      if(!a.aside.includes(1))send('care',1);
      openSheet('talk');return;
    }
    openSheet('teaBreak');return;
  }
  if(t==='objectLog'){
    if(state.rest){change('mail');return}
    if(state.report){openSheet('souvenir',state.report);return}
    openSheet(a?'log':'jobs');return;
  }
  if(t==='deskNote'){change('note');return}
  if(t==='sticky'){openSheet('sticky');return}
  if(t==='radioLine'){
    if(!state.stars.length){change('users');toast('选一位干员加入常联系，就能从短波台约信。');return}
    openSheet('radioLine');return
  }
}
function objectSheet(key) {
  const s=state;
  if(key==='teaBreak'){
    const items=[
      ['桌上有两只杯子。阿米娅用手背碰了碰其中一只，把它推给您。','这杯是刚好的。另一杯还得吹一会儿，所以今天，换我晚一点再走。'],
      ['杯底下一圈浅浅的水痕，被人用笔接成一弯月亮。','我试着把它擦掉，后来又想，给今天留个小记号也很好。'],
      ['杯沿上搁着一小包糖，纸袋的开口折成了两只长耳朵。','博士，您还记得上次说过，一包糖分两杯正好吗？我有记下来。'],
      ['办公桌的右手边有一只没洗的杯子。您伸手时，她先把它抱走了。','这只是我的。您的那只在我那边……我忙起来也会拿错。']
    ];
    const pair=items[(s.next-1)%items.length];
    return ['茶还热着',`<div class="talkLine"><small>${pair[0]}</small><p>“${pair[1]}”</p><div class="signed">阿米娅</div></div><div class="line">${btn('dismiss','把杯子放回去','tea')}${btn('talk','再说两句','message',null,'action small')}</div>`];
  }
  if(key==='sticky')return ['写给这一班的自己',`<div class="paperSlip">${esc(s.active?.bookmark||s.sticky)}</div>${btn('nav','打开手记','note','note','key')}`];
  if(key==='radioLine')return ['短波通信',`<p>从常联系人里挑一位，下一封信优先接通。当前信件不受影响。</p><div class="choices">${s.stars.filter(i=>!crew[i].chapter&&!s.muted.includes(i)).map(i=>listButton('radioPick',crew[i].name,crew[i].task,'signal',i,s.queue===i)).join('')||'<small>暂无可约的常联系人。独立档案和已静音的干员不参与通信。</small>'}</div>${btn('nav','编辑常联系人','users','users','key')}`];
  return null;
}

const pendantArt=`<svg viewBox="0 0 150 150" fill="none" stroke-linejoin="round" aria-hidden="true">
 <defs><linearGradient id="blueStone" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#e2ffff"/><stop offset=".4" stop-color="#4ddcee"/><stop offset="1" stop-color="#1367bf"/></linearGradient><linearGradient id="lace"><stop stop-color="#8ce5ff"/><stop offset=".52" stop-color="#468dcc"/><stop offset="1" stop-color="#275780"/></linearGradient></defs>
 <circle cx="75" cy="75" r="68" stroke="#c4e7f0" opacity=".4" stroke-dasharray="2 6"/>
 <path d="M75 65Q12 12 28 55L24 71Q23 83 68 72Q41 92 29 110L51 104L51 120Q66 108 74 79Q84 109 99 118L99 104L122 108Q111 88 82 71Q127 85 125 72L121 53Q129 13 75 65" fill="url(#lace)" stroke="#aeddec" stroke-width="1.8"/>
 <path d="M74 68Q20 34 28 58Q28 70 74 68M78 67Q130 33 121 58Q118 67 78 67M75 74L46 101L51 98M78 75L103 103" stroke="#1d416c" fill="#1d416c" stroke-width="3"/>
 <path d="M66 61L84 61L87 78L64 78Z" fill="#1e4173" stroke="#ebcd91" stroke-width="2"/>
 <path d="M75 62L92 79L75 111L58 79Z" stroke="#d9ad68" stroke-width="4" fill="#092744"/><path d="M75 68L87 79L75 103L63 79Z" fill="url(#blueStone)"/>
 <path d="M63 79L75 83L87 79L75 68Z" fill="#d3ffff"/><path d="M63 79L75 83V103Z" fill="#0ac1d9"/>
 <path d="M38 45Q45 46 57 54M93 56Q113 37 119 44M76 67L90 80" stroke="#fff9cf" stroke-width="2" stroke-linecap="round"/>
 <circle cx="75" cy="26" r="7.5" stroke="#f7cb83" stroke-width="2.5"/><circle cx="75" cy="37" r="6" stroke="#cf9255" stroke-width="2"/>
 <path d="M75 42L75 60" stroke="#e2bc85" stroke-width="2.5"/>
</svg>`;
const signature=`<svg class="signature" viewBox="0 0 114 39" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-label="阿米娅手书">
 <path d="M4 32C27 7 34-3 27 21L24 33 M8 22Q14 18 40 15 M32 27L40 16L37 24Q49 10 44 23Q57 8 51 23Q52 24 59 18L63 14L60 22Q65 22 71 13Q67 32 79 12Q67 49 62 34C59 31 72 25 85 18C96 4 91 17 84 21Q78 24 83 15Q85 11 91 13L88 19Q91 24 102 11 M64 8L65 6 M28 34Q66 25 108 28 M99 4L104 1L106 6L111 6L105 10Z"/>
</svg>`;
window.addEventListener('resize',()=>positionItems());


let shipFilter=0,roomName='';
function routes(a){
  const names=['全部','主事务','办公室','舱室频道'];
  const types=t=>t.kind==='side'?1:t.kind==='ambient'||t.kind==='duo'?3:t.mail||t.kind==='counter'||t.kind==='care'||t.kind==='afternote'||t.title==='上一班留下的纸条'?2:1;
  const counts=names.map((_,i)=>a.timeline.filter(t=>!i||types(t)===i).length);
  const rooms=[...new Set(a.timeline.filter(t=>types(t)===3).map(t=>t.title))];
  const visible=shipFilter?a.timeline.filter(t=>types(t)===shipFilter&&(shipFilter!==3||!roomName||t.title===roomName)):a.timeline;
  const spot=[[186,69],[106,89],[265,39],[307,73]][shipFilter];
  const which=stories[a.scenario];
  const room=['罗德岛',which.place,'博士办公室',roomName||'全舰频道'][shipFilter];
  const status=[a.ended?'已交班':a.paused?'暂停':'值班中',a.returned?'已办':a.dispatched?'已接手':'已安排','往来',a.ended?'已归档':'收听中'][shipFilter];
  const path=`M ${spot[0]} ${spot[1]} L ${spot[0]+29} ${spot[1]-25} H 375`;
  return `<section class="bridge"><div class="sketch"></div>
   <svg viewBox="0 0 540 125" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="#73f3fd" class="routeLine" pathLength="1"/><circle cx="${spot[0]}" cy="${spot[1]}" r="8" stroke="#72f8ff" fill="#064466b0"/><circle cx="${spot[0]}" cy="${spot[1]}" r="3" fill="#bfffff"/></svg>
   <div class="station"><small>${esc(status)}</small><b>${esc(room)}</b><span>${visible.length} 条记录</span></div></section>
   ${!a.ended&&shipFilter<=1?`<div class="line fieldCall"><small class="ell">${esc(which.place)} · ${esc(which.title)}</small>${a.checkIn?btn('read','回看现场短讯','mail',a.checkIn,'pill'):btn('callField',Desk.currentMail(state)?'先读手上的信':'询问现场','signal',null,'pill')}</div>`:''}
   <div class="routeTabs">${segments(names.map((v,i)=>v+' '+counts[i]),shipFilter,'shipChannel')}</div>
   ${shipFilter===3&&rooms.length?`<div class="buttons rooms">${['',...rooms].map(room=>btn('chooseRoom',room||'全舰',null,room,room===roomName?'pill now':'pill')).join('')}</div>`:''}
   ${timeline(a,visible.slice().reverse(),true)}`;
}
function recordNote(rec){
  const m=state.letters.find(x=>x.shift===rec.id && x.who===0);
  if(m&&(!m.custom||m.custom.same)) {
    if(m.branch==='joined')return '那张取餐号是从第二双筷子的纸套里掉出来的。背面有六行很小的字，末尾写着「博士那份也留好」。';
    if(m.branch==='further')return '桌边添了把椅子。她承认只吃了一块土豆，后来又把两只饭盒都打开了。';
    if(m.branch==='away')return '她在盒盖上写了「两分钟。记得先取下盖子」。下面的字小了些，「忙完以后再来看我」。';
  }
  const echo=state.history.find(a=>a.id===rec.id+1)?.echo;
  return echo||rec.endNote;
}

