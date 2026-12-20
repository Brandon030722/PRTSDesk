'use strict';
// The setting "by time" starts one session immediately. The regular duration preset is preserved.
const Planner=(()=>{
  const target=n=>Math.floor(frame.now/60000)*60000+n*60000;
  const base=()=>Math.ceil((frame.now+300000)/60000)-Math.floor(frame.now/60000);
  const pick=n=>Math.round(Desk.clip(n,base(),240));
  function dialTime(value){
    const m=Desk.untilTime(value,frame.now);
    const n=m?(m-frame.now)/60000:0;
    return {m,n};
  }
  function sheet(byTime){
    const modes=segments(['按时长','按交班时刻'],byTime?1:0,'timeTab');
    if(!byTime)return ['自定时长',modes+field('minuteInput','值班分钟数',customTime||state.prefs.minutes,'5 到 240','inputmode="numeric" maxlength="3" autofocus')+
      `<div class="line"><small>5 – 240 分钟，按整分钟计</small>${btn('minuteOK','确定','check',null,'action small')}</div>`,'durationSheet'];
    const n=pick(customTime||state.prefs.minutes);
    const dots=Array.from({length:25},(_,i)=>`<path transform="rotate(${-135+i*11.25} 73 73)" d="M73 23v${i%6?4:9}" opacity="${i%6?.33:.85}"/>`).join('');
    const nowMinute=Math.floor(frame.now/60000);
    const q=Math.ceil((nowMinute+base())/15)*15;
    return ['定好交班时间',modes+`<div class="dialWrap">
      <div id="dial" role="slider" tabindex="0" aria-label="拖动选择交班时刻" aria-valuemin="${base()}" aria-valuemax="240">
        <svg viewBox="0 0 146 146" fill="none" stroke-linecap="round" stroke="currentColor" aria-hidden="true">
          <circle cx="73" cy="73" r="58" stroke-width="6" opacity=".14" pathLength="360" stroke-dasharray="270 360" transform="rotate(135 73 73)"/>
          <circle id="dialArc" cx="73" cy="73" r="58" pathLength="360" stroke-width="5" stroke-dasharray="0 360" transform="rotate(135 73 73)"/>${dots}
          <g id="handle"><circle cx="73" cy="15" r="8" fill="#ccfaff" stroke-width="1"/><circle cx="73" cy="15" r="3" fill="#057e99" stroke-width="0"/></g>
        </svg>
        <span id="dialDuration"></span><small>分钟</small>
      </div>
      <div class="when">${field('deadline','交班时刻',hhmm(target(n)),'22:30','maxlength="5" autofocus')}
        <small id="untilHelp"></small>
      </div>
    </div>
    <div class="timeslot">${[q,q+15,q+30,q+60].map(t=>btn('quarter',hhmm(t*60000),null,t*60000,'pill')).join('')}</div>
    <small>拖动表盘，或输入未来 5 分钟至 4 小时内的时间。开班后暂停，交班时间也会顺延。</small>
    <div class="footerline">${btn('untilStart','现在开始值班','arrow',null,'action')}</div>`,'durationSheet'];
  }
  function sync(){
    if(!$('deadline'))return;
    const {m,n}=dialTime($('deadline').value);
    const degrees=270*n/240;
    const num=Math.ceil(n);
    const dial=$('dial');
    $('dialDuration').textContent=m?num:'—';
    $('dialArc').setAttribute('stroke-dasharray',degrees+' 360');
    $('handle').setAttribute('transform','rotate('+(-135+degrees)+' 73 73)');
    dial.setAttribute('aria-valuenow',m?num:base());
    dial.setAttribute('aria-valuetext',m?'值班到 '+hhmm(m):'请重新设定时间');
    $('deadline').setAttribute('aria-invalid',String(!m));
    $('untilHelp').textContent=m?'现在 '+hhmm(frame.now)+' · '+(Desk.day(m)===Desk.day(frame.now)?'今天':'次日'):'请输入有效时间，如 22:30';
    const start=layer.querySelector('[data-do=untilStart]');
    start.disabled=!m;
    start.innerHTML=esc(m?'开始值班，'+(Desk.day(m)===Desk.day(frame.now)?'':'次日 ')+hhmm(m)+' 交班':'请检查交班时刻')+icon('arrow',16);
    for(const b of layer.querySelectorAll('[data-do=quarter]'))b.classList.toggle('selected',+b.dataset.v===m);
  }
  function set(val){
    $('deadline').value=hhmm(val);sync();
  }
  function bind(){
    const el=$('dial');if(!el)return;
    let id=null,last=0;
    const move=e=>{
      if(e.pointerId!==id)return;
      const b=el.getBoundingClientRect(),dx=e.clientX-b.x-b.width*.5,dy=e.clientY-b.y-b.height*.5;
      if(Math.hypot(dx,dy)<18)return;
      let angle=Math.atan2(dx,-dy)*180/Math.PI;
      if(Math.abs(angle)>135&&last)angle=last>0?135:-135;
      last=angle;set(target(pick((angle+135)/270*240)));
    };
    el.onpointerdown=e=>{if(e.button||id!==null)return;id=e.pointerId;last=0;el.setPointerCapture(id);move(e)};
    el.onpointermove=move;
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{if(e.pointerId===id)id=null};
    el.onkeydown=e=>{
      const step=({ArrowUp:1,ArrowDown:-1,ArrowLeft:-1,ArrowRight:1,PageUp:15,PageDown:-15,Home:-240,End:240})[e.key];
      if(!step)return;e.preventDefault();let v=dialTime($('deadline').value);
      set(target(pick(Math.ceil(v.n||state.prefs.minutes)+step)));
    };
    $('deadline').oninput=sync;sync();
  }
  function start(){
    const {m}=dialTime($('deadline').value);
    if(!m){$('deadline').focus();Flow.transition($('untilHelp'),'row');return}
    if(!finishDraft(true))return;
    closeSheet();post('start',{until:m});
  }
  return {sheet,bind,set,start,sync};
})();
