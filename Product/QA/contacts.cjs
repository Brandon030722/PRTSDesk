const {mount,browser,snap}=require('./fixture.cjs'),assert=require('node:assert/strict');
(async()=>{
 const b=await browser();
 try{
  const p=await mount(b,{viewport:{width:869,height:600}});
  p.setDefaultTimeout(3200);
  await p.evaluate(()=>showPage('users'));
  const filter=p.locator('#tag'),search=p.locator('#crewQuery');
  const button=k=>p.locator('#profile [data-do="'+k+'"]');
  const count=()=>p.locator('.personRow').count();
  const name=()=>p.locator('#profile h2').textContent();
  assert.equal(await count(),205);
  await filter.selectOption('six');assert.equal(await count(),107);
  await filter.selectOption('archive');assert.equal(await count(),5);
  assert.equal(await button('buddy').count(),0);assert.equal(await button('invite').count(),0);
  await filter.selectOption('all');
  const ids=await p.evaluate(()=>crew.slice(200).map(c=>({name:c.name,n:Desk.byName(c.name)})));
  for(const it of ids){
   await search.fill(it.name);await search.press('Enter');assert.equal(await name(),it.name);
   await button('star').click();await button('invite').click();await button('buddy').click();
   let data=await p.evaluate(()=>getData());
   assert(data.stars.includes(it.n));assert.equal(data.queue,it.n);assert.equal(data.buddy,it.n);
   await button('mute').click();
   data=await p.evaluate(()=>getData());assert.equal(data.queue,-1);assert.equal(data.buddy,-1);
   assert(data.muted.includes(it.n));assert.equal(await button('invite').count(),0);
   await button('mute').click();
   assert.equal(await button('invite').count(),1);
  }
  await search.fill('');await filter.selectOption('fave');assert.equal(await count(),5);
  await snap(p,'last-five');
  await filter.selectOption('all');
  const alt=await p.evaluate(()=>crew.flatMap(c=>c.alias.map(alias=>[alias,c.name])));
  for(const [alias,name] of alt){
   await search.fill(alias);assert((await p.locator('#peopleList .personRow b').allTextContents()).includes(name),alias);
  }
  await search.fill('');const jobs=await p.locator('#jobFilter option').count();
  let total=0;
  for(let i=0;i<jobs-1;i++){await p.locator('#jobFilter').selectOption(String(i));total+=await count()}
  assert.equal(total,205);
  console.log('PASS',ids.map(it=>it.name).join('、'),'saved, invited, buddy, mute, restore,',alt.length,'alternate names,',jobs-1,'groups,',total,'total, 107 six-star, 5 archives');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,720));process.exitCode=1});
