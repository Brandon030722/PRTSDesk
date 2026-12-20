const {browser,mount,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try {
  const p=await mount(b,{viewport:{width:1032,height:686}});p.setDefaultTimeout(3500);
  const prep=await p.evaluate(()=>{
    const e=dockRuntime;
    e.data({type:'pref',key:'minutes',value:90},now);
    for(let i=0;i<730;i++){
      e.data({type:'pref',key:'task',value:i%8},now);e.data({type:'start'},now);
      // Explicit appointments keep the archive load constant after ordinary letters run out.
      const officers=crew.map((c,k)=>c.chapter?-1:k).filter(k=>k>=0);
      let index=0;
      for(const slot of [...e.s.active.plan]){
        const step=slot-e.s.active.elapsed;
        e.data({type:'invite',id:officers[(3*i+index++)%officers.length]},now);
        now+=step*1000;e.tick(step,now);
      }
      const remaining=e.s.active.goal-e.s.active.elapsed;
      now+=remaining*1000;e.tick(remaining,now);now+=900000;
      if(i===31)e.data({type:'journal',id:i+1,value:'很久以前留下的一句私密手记'},now);
    }
    e.data({type:'accept'},now);e.effects=[];showPage('home');
    return {history:state.history.length,letters:state.letters.length};
  });
  console.log('test archive',JSON.stringify(prep));assert.equal(prep.letters,2190);
  const timings=await p.evaluate(()=>{
   const log=[];
   for(const route of ['mail','note','users','mail','note','home','mail','note']){
    const t=performance.now();change(route,false);void page.getBoundingClientRect();
    const elapsed=performance.now()-t;
    log.push([route,page.querySelectorAll('button').length,Math.round(elapsed*10)/10]);
   }
   return log;
  });
  console.log('sync render, layout: route, buttons, ms',JSON.stringify(timings));
  if(!process.argv.includes('--before')){
    assert(timings.filter(x=>['mail','note'].includes(x[0])).every(x=>x[1]<100));
    const act=(k,v)=>p.locator('[data-do="'+k+'"]'+(v===undefined?'':'[data-v="'+v+'"]')).first().click();
    await p.fill('#logFind','私密手记');
    assert.equal(await p.locator('.logs .inboxRow').count(),1);
    await act('selectLog',32);assert((await p.textContent('#logPaper')).includes('很久以前'));
    await p.fill('#logFind','');await p.fill('#logFind','没这件事没有呀');
    assert.equal(await p.locator('.logs .inboxRow').count(),0);
    await act('nav','mail');
    await p.fill('#mailFind','阿米娅');
    const info=await p.evaluate(()=>Array.from(page.querySelectorAll('[data-do=read]')).map(b=>b.textContent));
    assert(info.some(x=>x.includes('舰'))||info.length>1);
    const k=p.locator('.inboxRow[data-do=read]:not([data-v="0"])').first();await k.click();
    await act('favoriteLetter');await act('subList',1);assert.equal(await p.locator('.inboxRow').count(),1);
    await act('subList',0);await p.fill('#mailFind','');await act('mailPage',1);
    assert((await p.locator('#mailNav').innerText()).includes('2 /'));
    await snap(p,'long-mail');await act('nav','note');await act('logPage',1);await snap(p,'long-note');
    assert((await p.locator('#logNav').innerText()).includes('2 /'));
    console.log('PASS bounded archive, mail + journal paging and search');
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
