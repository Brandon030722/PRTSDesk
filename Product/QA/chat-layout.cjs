const {mount,browser}=require('./fixture.cjs');
const assert=require('node:assert/strict');
(async()=>{
  const b=await browser();
  try{
    const p=await mount(b,{viewport:{width:789,height:559}});
    const result=await p.evaluate(()=>{
      const overflow=[], checked={profiles:0,letters:0};
      testBridge({type:'start'});tick(540);showPage('users');
      for(const [i,c] of crew.entries()){
        const m={...state.letters[0],who:i,id:i+1};
        state.letters=[m];selection=m.id;
        const profile=$('profile');
        profile.innerHTML=bio(i);checked.profiles++;
        if(profile.scrollWidth>profile.clientWidth+1)overflow.push([c.name,'profile']);
      }
      activePage='mail';render();
      for(const [i,c] of crew.entries()){
        if(c.chapter)continue;
        for(const custom of [null,encore[c.name]].filter(x=>x!==undefined)){
          const m={...state.letters[0],who:i,id:i+1,custom};
          state.letters=[m];selection=m.id;
          const pane=document.querySelector('.readingPane');
          pane.innerHTML=readLetter(m);Chat.bind();checked.letters++;
          const box=$('writeInput');box.value='写一段长一点的草稿，换行时也要看得见。'.repeat(7);Chat.edit(box);
          if(pane.scrollWidth>pane.clientWidth+1||pane.scrollHeight>pane.clientHeight+1||$('paperBody').clientHeight<75)overflow.push([c.name,'chat']);
        }
      }
      return {overflow,checked};
    });
    assert.deepEqual(result.overflow,[]);console.log('PASS small window and multi-line drafts', result.checked);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
