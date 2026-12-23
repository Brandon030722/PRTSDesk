'use strict';
// Short, cancellable motion. The only repeating drawing is the weather layer while the desk is onscreen.
const Flow=(()=>{
  const PERIODS=[
    {id:'morning',label:'早晨',icon:'sunrise',dark:false},
    {id:'forenoon',label:'上午',icon:'sun',dark:false},
    {id:'afternoon',label:'下午',icon:'sun',dark:false},
    {id:'evening',label:'傍晚',icon:'sunset',dark:true},
    {id:'night',label:'夜晚',icon:'job7',dark:true}
  ];
  function periodFor(now,scenePref=0){
    if(scenePref>=1&&scenePref<=5)return PERIODS[scenePref-1];
    const h=new Date(now).getHours();
    if(h>=5&&h<9)return PERIODS[0];
    if(h>=9&&h<13)return PERIODS[1];
    if(h>=13&&h<17)return PERIODS[2];
    if(h>=17&&h<20)return PERIODS[3];
    return PERIODS[4];
  }
  let low=false,quiet=false,visible=true,control=null,timer=0,raf=0,night=true,period=PERIODS[4],stage='home',weatherOn=true;
  const transition=(node,key='enter',ms=260)=>{
    if(low||!node||!visible)return;
    const anims={
      enter:[{opacity:.15,transform:'translateY(8px)'},{opacity:1,transform:'none'}],
      pop:[{opacity:.18,transform:'scale(.973) translateY(8px)'},{opacity:1,transform:'none'}],
      row:[{opacity:0,transform:'translateX(-8px)'},{opacity:1,transform:'none'}],
      message:[{opacity:.1,transform:'translateY(12px) scale(.986)'},{opacity:1,transform:'none'}],
      pulse:[{transform:'scale(.94)'},{transform:'scale(1.025)',offset:.68},{transform:'scale(1)'}],
      pull:[{transform:'translateX(16px) rotate(1.5deg)',opacity:.4},{transform:'none',opacity:1}],
      report:[{opacity:.4,transform:'translateY(-12px) rotate(-1.4deg)'},{opacity:1,transform:'none'}]
    };
    return node.animate(anims[key]||anims.enter,{duration:ms,easing:'cubic-bezier(.18,.79,.22,1)',fill:'none'});
  };
  function setupRuler(node,start,render,done){
    if(control)control.cancel();
    if(!node){control=null;return}
    const canvas=node.querySelector('canvas'),ctx=canvas.getContext('2d'),space=8.8;
    let pointer=null,value=start,rounded=start,velocity=0,dragX=0,at=0,handler=0,lastFrame=0,goal=null,moving=false,wheelTimer=0,touch=false;
    const clip=x=>Desk.clip(x,5,240);
    const display=x=>{
      value=x;
      const n=Math.round(clip(value));if(n!==rounded){rounded=n;render(n)}
      node.setAttribute('aria-valuenow',n);node.setAttribute('aria-valuetext',n+' 分钟');
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w<1||h<1)return;
      const ratio=Math.min(3,window.devicePixelRatio||1);
      if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
      const count=Math.ceil(w/space/2)+1;
      for(let i=Math.max(5,rounded-count);i<=Math.min(240,rounded+count);i++){
        const d=i-value,xx=w/2+d*space;
        const near=Math.max(0,1-Math.abs(d)*.27);
        const tall=i%5===0;
        const height=(tall?19:9)+near*7;
        const a=Math.max(0,1-Math.pow(Math.abs(xx-w/2)/(w/2),2.4));
        ctx.fillStyle=i%5===0?'#e2f2ff':'#b9d0e5';
        ctx.globalAlpha=a*(tall?.95:.67);ctx.beginPath();ctx.roundRect(xx-.8,(h-height)/2,1.45,height,.7);ctx.fill();
      }
      ctx.globalAlpha=1;
    };
    const redraw=new ResizeObserver(()=>display(value));redraw.observe(canvas);
    function stop(){cancelAnimationFrame(handler);handler=0;velocity=0;goal=null;lastFrame=0;clearTimeout(wheelTimer)}
    function settle(){
      stop();display(rounded);if(moving){moving=false;done(rounded)}
    }
    function frame(t) {
      handler=0;
      const dt=Math.min(.034,lastFrame?(t-lastFrame)/1000:.016);lastFrame=t;
      if(goal===null){
        velocity*=Math.exp(-10.8*dt);
        let next=value+velocity*dt;
        if(next<5||next>240){next=clip(next);velocity=0}
        display(next);
        if(Math.abs(velocity)<3)goal=rounded;
      } else {
        const k=1-Math.exp(-29*dt);
        display(value+(goal-value)*k);
        if(Math.abs(value-goal)<.017){display(goal);settle();return}
      }
      handler=requestAnimationFrame(frame);
    }
    function to(n){
      stop();moving=true;goal=clip(n);if(low){display(goal);settle()}else handler=requestAnimationFrame(frame);
    }
    node.onpointerdown=e=>{
      if(e.button||pointer!==null)return;
      stop();pointer=e.pointerId;node.setPointerCapture(pointer);dragX=e.clientX;at=e.timeStamp;touch=false;
    };
    node.onpointermove=e=>{
      if(pointer!==e.pointerId)return;
      const dx=(dragX-e.clientX)/space;
      if(!touch&&Math.abs(dx)<.16)return;
      const dt=Math.max(5,e.timeStamp-at)/1000;
      touch=moving=true;velocity=Desk.clip(.25*velocity+.75*dx/dt,-165,165);at=e.timeStamp;dragX=e.clientX;
      const v=value+dx;display(clip(v)+Desk.clip((v-clip(v))*.17,-.63,.63));
    };
    node.onpointerup=e=>{
      if(e.pointerId!==pointer)return;
      pointer=null;
      if(!touch){const r=node.getBoundingClientRect();to(rounded+Math.round((e.clientX-r.left-r.width/2)/space));return}
      if(low||e.timeStamp-at>78||Math.abs(velocity)<9){velocity=0;to(rounded)}
      else handler=requestAnimationFrame(frame);
    };
    node.onpointercancel=node.onlostpointercapture=()=>{if(pointer!==null){pointer=null;settle()}};
    node.onwheel=e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();if(pointer!==null)return;
      const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
      if(!delta)return;
      stop();moving=true;
      display(clip(value+Math.sign(delta)*Math.min(5,Math.max(.2,Math.abs(delta)/20))));
      wheelTimer=setTimeout(settle,135);
    };
    node.onkeydown=e=>{
      const moves={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageUp:5,PageDown:-5,Home:-240,End:240};
      if(Object.hasOwn(moves,e.key)){e.preventDefault();to((goal??rounded)+moves[e.key])}
    };
    control={to,delta:n=>to((goal??rounded)+n),get:()=>rounded,flush:()=>{if(goal!==null)display(goal);settle()},cancel:()=>{stop();redraw.disconnect()}};
    display(value);
  }
  const random=(seed)=>{let k=seed;return ()=>{k=k*16807%2147483647;return k/2147483647}};
  const rand=random(2701);
  const traces=Array.from({length:37},(_,i)=>({x:rand(),y:rand(),speed:.02+rand()*.08,len:.005+rand()*.019,alpha:.12+rand()*.45,wait:rand(),width:.45+rand()*1.1}));
  function paint(now){
    const el=document.getElementById('weather'),ctx=el.getContext('2d');
    const w=el.clientWidth,h=el.clientHeight;
    const scale=Math.min(1.5,window.devicePixelRatio||1);
    if(!w||!h||!visible||low||quiet||!weatherOn)return;
    if(el.width!==Math.round(w*scale)||el.height!==Math.round(h*scale)){el.width=Math.round(w*scale);el.height=Math.round(h*scale)}
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
    const t=now/1000;
    const bgW=Math.max(w,h*1.60),bgH=bgW/1.60;
    ctx.save();ctx.translate((w-bgW)/2,(h-bgH)/2);
    ctx.globalCompositeOperation='lighter';
    const pid=period.id;
    const isRain=pid==='night';
    const dustColor=pid==='morning'?'255,222,190':pid==='forenoon'?'240,249,255':pid==='afternoon'?'255,222,148':'255,194,152';
    const dustBase=pid==='forenoon'?.16:pid==='evening'?.15:.24;
    for(const z of traces){
      if(isRain){
        const progress=(z.y+t*z.speed*.38)%1;if(progress>z.wait*.4+.59)continue;
        const x=(z.x*.59-.024*progress)*bgW,y=progress*.52*bgH;
        if(y>bgH*.47||(x>bgW*.065&&x<bgW*.25&&y>.25*bgH)||x<.022*bgW)continue;
        ctx.strokeStyle='rgba(166,223,255,'+z.alpha*.46*Math.sin(progress*Math.PI)+')';ctx.lineWidth=z.width*.65;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+1,y-z.len*bgH);ctx.lineTo(x,y);ctx.stroke();
      }else{
        const x=bgW*(.026+z.x*.48+Math.sin(z.y*6+t*.34)*.013),y=bgH*(.12+.43*((t*z.speed*.23+z.y)%1));
        ctx.fillStyle='rgba('+dustColor+','+(dustBase+.16*Math.cos(t*.84+z.x*55))+')';
        ctx.beginPath();ctx.arc(x,y,z.width*.96,0,2*Math.PI);ctx.fill();
      }
    }
    if(pid==='night'||pid==='evening'){
      const a=.7+.13*Math.sin(t*1.43)+.08*Math.sin(t*3.4);
      const peak=pid==='night'?.18:.13;
      const x=bgW*.195,y=bgH*.38,r=bgW*.095,g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(255,191,86,'+(peak*a)+')');g.addColorStop(1,'#f89c4100');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    ctx.restore();timer=setTimeout(()=>{raf=requestAnimationFrame(paint)},isRain?52:72);
  }
  function work(){
    clearTimeout(timer);cancelAnimationFrame(raf);
    const el=document.getElementById('weather');
    if(!visible||low||quiet||!weatherOn){el.getContext('2d').clearRect(0,0,el.width,el.height);return}
    raf=requestAnimationFrame(paint);
  }
  function sync(frame,view,vis){
    const nextPeriod=periodFor(frame.now,frame.prefs.scene);
    const nextNight=nextPeriod.dark;
    const limit=frame.reduce||matchMedia('(prefers-reduced-motion:reduce)').matches||frame.prefs.motion===0;
    const silent=frame.prefs.motion===1||frame.quiet&&frame.active;
    const nextOn=view==='home';
    const changed=period.id!==nextPeriod.id||night!==nextNight||visible!==vis||limit!==low||silent!==quiet||nextOn!==weatherOn||!stage;
    period=nextPeriod;night=nextNight;visible=vis;low=limit;quiet=silent;stage=view;weatherOn=nextOn;
    document.body.dataset.period=period.id;
    document.body.classList.toggle('day',!night);document.body.classList.toggle('still',!!low);document.body.classList.toggle('inner',view!=='home');
    if(changed||(!raf&&!timer))work();
  }
  document.addEventListener('pointermove',e=>{
    if(low||!visible)return;
    const target=e.target.closest('.glass');
    if(target){const b=target.getBoundingClientRect();target.style.setProperty('--spec',Math.round((e.clientX-b.left)/b.width*100)+'%')}
  });
  return {sync,transition,setupRuler,periodFor,periods:PERIODS,get ruler(){return control},get still(){return low},get night(){return night},get period(){return period}};
})();
