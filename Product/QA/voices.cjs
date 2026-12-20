const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const box=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nglobalThis.people=crew;globalThis.answers=extras;',box);
const {people,answers}=box;
let when=new Date(2026,11,19,16,0).getTime();
function act(type,id,value,dt=0){
 when+=dt*1000;
 let r=JSON.parse(box.operate(type?JSON.stringify({type,id,value}):'',dt,when));assert(!r.failed);return r;
}
const lengths={},unique={};let longer=0,archived=0;
for(let i=0;i<people.length;i++){
 when=new Date(2026,11,19,16,0).getTime();
 const c=people[i],extra=answers[c.name];assert(extra,c.name);
 for(const [k,v]of Object.entries(extra)){
  lengths[k]=Math.max(lengths[k]||0,[...v].length);
  const set=(unique[k]??=new Set());assert(!set.has(v),c.name+' '+k+' repeated');set.add(v);
 }
 if(c.chapter){archived++;continue}
 box.loadDesk('');act('invite',i);act('start');act('visit');
 const get=()=>JSON.parse(box.quickPack(1));
 let p=get();assert.equal(p.name,c.name);assert(p.defer);assert.equal(p.options.length,2);
 assert.equal(p.options[1].label,extra.ask);act('reply',1,'ask');
 p=get();assert.equal(p.text,extra.reply);assert.equal(p.options[0].label,extra.further);
 act('reply',1,'further');p=get();assert.equal(p.text,extra.last);
 const follow=JSON.parse(box.snapshotDesk());assert.equal(follow.later[i],extra.back);
 act(null,0,0,1500);act('start');
 if(i>0){
   act('invite',i);act('visit');
   const db=JSON.parse(box.snapshotDesk()),m=db.letters.find(x=>x.who===i&&x.shift===db.active.id);
   assert(m&&m.id>1,c.name);assert.equal(JSON.parse(box.quickPack(m.id)).text,extra.back,c.name)
 }
 else assert.equal(JSON.parse(box.snapshotDesk()).active.echo,extra.back);
 longer++;
}
console.log('longer',longer,'archive appendices',archived,'unique fields',Object.fromEntries(Object.entries(unique).map(([k,v])=>[k,v.size])),'maximum visible lengths',lengths);
let encoreCount=0;
const encore=vm.runInContext('encore',box);
for(const [name,text] of Object.entries(encore)){
  const i=people.findIndex(c=>c.name===name);
  box.loadDesk('');act('buddy',i);act('start');act('visit');
  act('reply',1,'joined');
  act(null,0,0,1500);act('start');act('visit');
  let rec=JSON.parse(box.snapshotDesk()).letters[0];
  const id=rec.id;
  assert.equal(rec.who,i);assert.equal(JSON.parse(box.quickPack(id)).text,text.voice);
  assert.notEqual(text.voice,people[i].voice);
  assert.equal(JSON.parse(box.quickPack(id)).options[1].label,text.extra.ask);
  act('reply',id,'ask');assert.equal(JSON.parse(box.quickPack(id)).text,text.extra.reply);
  act('reply',id,'further');assert.equal(JSON.parse(box.quickPack(id)).text,text.extra.last);
  act(null,0,0,1500);const db=box.snapshotDesk();box.loadDesk(db);
  act('start');act('visit');rec=JSON.parse(box.snapshotDesk()).letters[0];
  assert.equal(JSON.parse(box.quickPack(rec.id)).text,text.extra.back);
  encoreCount++;
}
console.log('PASS repeat visit, second question, handover and subsequent return',encoreCount);
