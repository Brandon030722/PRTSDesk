'use strict';
const Fold = (()=>{
  const root=document.getElementById('hud');
  let k=0,raf=0,target=0,v=0,prev=0,active=false,generation=0;
  function seek(amount,left) {
    active=true;k=Math.max(0,Math.min(1,amount));
    root.classList.remove('compact');root.classList.add('morph');
    root.style.left=left?'0':'auto';root.style.right=left?'auto':'0';
    root.style.setProperty('--k',k.toFixed(4));root.style.setProperty('--vis',Math.max(0,1-2.6*k).toFixed(3));
  }
  function drag(k,left){
    cancelAnimationFrame(raf);raf=0;prev=0;v=0;
    seek(k,left);
  }
  function reset(compact,left=false) {
    active=false;cancelAnimationFrame(raf);raf=0;prev=v=0;
    k=compact?1:0;
    root.classList.remove('morph');root.classList.toggle('compact',compact);
    root.style.left=left?'0':'auto';root.style.right=left?'auto':'0';
  }
  function settle(compact,left,seq,reduce) {
    target=compact?1:0;generation=seq;
    cancelAnimationFrame(raf);
    let began=performance.now();
    const finish=()=>{
      reset(compact,left);
      window.webkit?.messageHandlers?.desk?.postMessage({type:'folded',value:compact,id:generation});
    };
    if(reduce){finish();return}
    seek(k,left);
    function advance(now){
      const dt=Math.min(.041,prev?(now-prev)/1000:.012);
      const n=Math.ceil(dt/.006)||1;prev=now;
      for(let i=0;i<n;i++){
        v+=(665*(target-k)-46*v)*dt/n;
        k+=v*dt/n;
      }
      if(Math.abs(k-target)<.003&&Math.abs(v)<.28||now-began>440){finish();return}
      seek(k,left);raf=requestAnimationFrame(advance);
    }
    raf=requestAnimationFrame(advance);
  }
  return {drag,settle,reset,get active(){return active},get k(){return k}};
})();

window.FoldAPI=Fold;
