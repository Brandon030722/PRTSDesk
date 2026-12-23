'use strict';
(()=>{
 const $=id=>document.getElementById(id),send=body=>window.webkit?.messageHandlers?.desk?.postMessage(body);
 let data=null,expanded=false,last='';
 const action=(value,id=0)=>send({type:'office',value,id,shift:data?.shift||0});
 $('assist').onclick=()=>action('assistant');
 $('back').onclick=()=>{expanded=false;paint()};
 $('greet').onclick=()=>{if(data.greeted)$('back').click();else action('greet',data.at)};
 $('dispatch').onclick=()=>{
  if(data.action==='visit'){expanded=true;paint()}
  else action(data.action,data.mail);
 };
 function paint(){
   const d=data;if(!d)return;
   document.body.dataset.visit=d.visit||'';
   document.body.classList.toggle('night',!!d.night);
   $('glass').hidden=d.card===false;
   $('name').textContent=d.title;
   $('note').textContent=d.greeted?'收到了你的回应':d.note;
   const index=d.person-1,sheet=Math.floor(index/36);
   $('face').className=d.person<0?'blank':d.person===0?'amFace':'face'+sheet;
   $('face').style.backgroundPosition=d.person<=0?'center':(index%6*20)+'% '+(Math.floor(index%36/6)*100/(sheet===5?3:5))+'%';
   $('dispatch').title={visit:'听听他们在说什么',log:'查看舰内进展',mail:'打开桌边回信',assistant:'和阿米娅说说话'}[d.action];
   $('dispatch').hidden=expanded;$('detail').hidden=!expanded;
   $('who').textContent=d.greeted?d.name+' → 博士':d.title;
   $('story').textContent=d.greeted?d.answer:d.body||'';
   $('greet').textContent=d.greeted?'继续工作':d.choice||'挥挥手';
 }
 window.OfficeView={update(d){
   document.body.hidden=!d;
   if(!d||d.card===false||d.visit!=='chief'||d.shift!==data?.shift||d.at!==data?.at)expanded=false;
   data=d;
   const key=d?JSON.stringify({...d,time:0}):'';
   if(last!==key){last=key;paint()}
 }};
 send({type:'readyLoft'});
})();
