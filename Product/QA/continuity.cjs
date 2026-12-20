const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));
const box = vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+
  '\nObject.assign(this,{Life,Desk,crew,duets,encore,correspondence,stories,CabinNews})',box);
const {Life,Desk,crew,duets,encore,correspondence,stories,CabinNews}=box;
const now=new Date(2026,11,19,12,6).getTime();
const start=(name='阿米娅')=>{
  const e=new Desk.Engine();
  const send=(type,id,value)=>e.data({type,id,value},now);
  send('invite',Desk.byName(name));send('start');
  return {e,s:e.s,a:e.s.active,send};
};
const context=m=>JSON.parse(JSON.parse(correspondence.make(m,'接下来呢？')).context);
const names=new Set();
for(const [pair,title,x,y,choice,answer] of duets){
  const {s,a}=start();s.queue=-1;
  const ids=pair.split('/').map(n=>Desk.byName(n));
  ids.forEach(i=>{assert(crew[i].diction);assert(!names.has(i));names.add(i)});
  s.muted=Life.staff.filter(i=>!ids.includes(i));
  // Keep only these two actors eligible at a free slot.
  const scene=Life.cast(s,a,180,now,2,0,[],[]);
  assert.equal(scene.title,title);assert.deepEqual([...scene.pair],ids);
  assert.deepEqual([...scene.lines],[x,y]);assert.equal(scene.choice,choice);assert.equal(scene.answer,answer);
  a.elapsed=180;a.office.push({scene,at:180,i:0});
  const prompt=JSON.parse(JSON.parse(Life.prompt(s,a.id,180,1)).context);
  assert.deepEqual(prompt.对话双方.map(v=>v.口吻),ids.map(i=>crew[i].diction));
  s.muted.push(ids[1]);assert(!Life.prompt(s,a.id,180,1));
  assert(!Life.cast(s,a,550,now,3,0,[],[]));
}
assert.equal(names.size,200);console.log('PASS 100 fixed pairs, 200 unique speakers, correct voice order and muting');
for(const plan of [1,2]){
  const {send,s,a}=start();send('promise',a.id,plan);send('visit');
  const m=s.letters[0];assert.equal(m.who,0);
  assert.match(Desk.textOf(m).src.voice,plan===1?/咱们去吃饭/:/去带饭/);
  assert(!Desk.textOf(m).src.voice.includes('还下得来'));
}
const {e,s,send}=start('德克萨斯');send('visit');
const m=s.letters[0];send('online',m.id,{q:'问过门卫了吗？',a:'他在接电话。'});
e.tick(361,now+361000);
assert.equal(m.branch,'chat');assert.equal(context(m).本信经过.at(-1).内容,'他在接电话。');
assert(Desk.valid(s));assert(Desk.valid(new Desk.Engine(e.dump()).s));
const watch=encore['德克萨斯'];assert.match(watch.voice,/八点零五.*七点五十五/);
assert.match(watch.joined,/慢了十分钟/);assert.match(watch.away,/八点十分/);
const turn={...m,online:[],branch:'joined',custom:watch};
assert.equal(context(turn).本信经过[0].博士做了什么,watch.act);
assert.equal(context(turn).本信经过[1].发生的事,watch.joined);
console.log('PASS both meal plans, clock arithmetic, action/scene roles and no false timeout after live reply');
assert.equal(CabinNews.cues.length,stories.length);
for(const [i,story] of stories.entries()){
  const record=context({...turn,custom:{...story.side,side:i+1}});
  assert(!record.原话);assert.equal(record.你转交的现场记录,story.side.voice);
}
console.log('PASS 24 field records kept separate from the sender dialogue');
