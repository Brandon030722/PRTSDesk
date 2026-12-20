const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
process.chdir(require('node:path').join(__dirname,'..'));
const ctx=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nObject.assign(this,{Desk,Conversation,Life,correspondence})',ctx);
const {Desk,Conversation:C,Life,correspondence}=ctx;
let e,now;
const act=(type,id,value,extra={})=>e.data({type,id,value,...extra},now);
function begin(i){
 now=Date.now();e=new Desk.Engine();act('invite',i);act('start');act('visit');return e.s.letters[0];
}
function next(){
 now+=1500000;e.tick(1500,now);e=new Desk.Engine(e.dump());act('start');
}
const input=(m)=>JSON.parse(JSON.parse(correspondence.make(m,'接下来呢？',e.s,now)).context);
const patch={kind:'约定',summary:'约好带星图。',next:'去甲板吗？',choice:'拿上星图',start:'我拿手电。',end:'手电已蒙好红纸。',later:'红纸夹在星图里。',id:0};
for(const i of Life.staff){
 const first=begin(i);
 act('online',first.id,{q:'看星星。',a:'好。',memory:[patch]});
 next();if(i)act('visit');
 const n=C.notes(e.s,i)[0],id=n.thread,m=e.s.letters.find(x=>x.id===id);
 assert(m&&C.card(e.s,m));assert.equal(n.stage,'offer');
 act('followPlan',id,'go',{note:n.id+1});assert.equal(n.stage,'offer');
 act('followPlan',id,'go',{note:n.id});assert.equal(n.stage,'doing');
 assert(Life.spot(i,now,e.s).doing.includes('约好'));
 e.tick(89,now+=89000);assert.equal(n.stage,'doing');
 e.tick(2,now+=2000);assert.equal(n.stage,'done');assert.equal(n.kind,'完成');
 const words=Desk.textOf(m,e.s).thread.map(r=>r[1]);
 assert(words.includes(patch.start)&&words.includes(patch.end)&&words.includes(patch.next));
 next();assert.equal(C.notes(e.s,i)[0].stage,'returned');
 const thread=Desk.textOf(e.s.letters.find(x=>x.id===id),e.s).thread;
 assert.equal(thread.filter(r=>r[1]===patch.later).length,1);
 assert(!JSON.stringify(e.s.active.timeline).includes('红纸'));
 assert(Desk.valid(e.s));
}
console.log('PASS 200 contacts, explicit confirmation, 90s, completion and next shift');
let m=begin(0);
act('online',m.id,{q:'带星图。',a:'好。',memory:[patch]});next();
for(const v of ['later','stop']){
 const n=C.notes(e.s,0)[0];assert.equal(n.stage,'offer');
 act('followPlan',n.thread,v,{note:n.id});assert.equal(n.stage,v);next();
}
assert.equal(C.notes(e.s,0)[0].stage,'stop');assert(!C.greeting(e.s,e.s.active));
console.log('PASS postponed once then declined');
m=begin(0);
for(let i=0;i<1000;i++)act('online',m.id,{q:'第'+i+'次约会',a:'回话'+i,memory:[{kind:'近况',summary:'记录第'+i+'件事',id:0}]});
const full=input(m),rows=full.只属于你和博士的往事;
assert.equal(rows.length,1000);
assert.equal(full.本信经过.filter(Array.isArray).length,994);
for(let i=0;i<1000;i++){
 assert.equal(rows[i][4],'记录第'+i+'件事');
 if(i<994)assert.deepEqual(full.本信经过[i],['第'+i+'次约会','回话'+i]);
}
const raw=rows.map(([id,d,k,kind,summary])=>({id,当时:full.日期表[d],相隔班次:k,状态:kind,内容:summary}));
const packed=Buffer.byteLength(JSON.stringify([rows,full.日期表,full.往事列])),baseline=Buffer.byteLength(JSON.stringify(raw));
assert(packed<baseline);
console.log('PASS 1000 memories, 1000 turns. UTF8 bytes for memory table',baseline,'->',packed);
assert(!JSON.stringify(input({who:1,branch:'',online:[]})).includes('记录第'));
act('pref',0,true,{key:'privacy'});assert(!JSON.stringify(input(m)).includes('第0次约会'));assert(!C.prepare(e.s,-1));
m=begin(0);
for(let i=0;i<17;i++)act('online',m.id,{q:'约好去看看'+i,a:'好。',memory:[]});
let count=0;
while(C.count(e.s)){
 const job=C.prepare(e.s,-1);
 const t=JSON.parse(job.context).自由对话;assert.equal(t[0][0],'约好去看看'+count);count+=t.length;
 assert(C.accept(e.s,job.ticket,[patch]));assert(!C.accept(e.s,job.ticket,[patch]));
 e=new Desk.Engine(e.dump());
}
assert.equal(count,17);
m=begin(0);act('reply',m.id,'away');
const job=C.prepare(e.s,-1);assert(job);assert(C.accept(e.s,job.ticket,[patch]));
assert.equal(C.notes(e.s,0)[0].kind,'经历');
C.remove(e.s,C.notes(e.s,0)[0].id);assert(!C.prepare(e.s,-1));
console.log('PASS isolation, pause, restart, no replay and unanswered letter attribution');
