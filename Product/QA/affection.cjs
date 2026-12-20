const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
process.chdir(require('node:path').join(__dirname,'..'));
const x=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nObject.assign(this,{Desk,Conversation,Life,Affection,ContextBudget,correspondence})',x);
const {Desk,Conversation:C,Life,Affection:A,ContextBudget:B,correspondence}=x;
const e=new Desk.Engine(),s=e.s,act=(type,id,value,extra={})=>e.data({type,id,value,...extra});
for(const i of Life.staff){
 act('direct',i);const m=s.letters.find(x=>x.who===i);assert(m?.custom.direct);
 for(let n=0;n<5;n++)act('online',m.id,{q:'你好',a:'今天见。',memory:[]});
 assert.equal(A.points(s,i),12);assert.equal(A.canAsk(s,i),false);
 const b=s.affection.by[i];b.points=79;assert(!A.decide(s,i,'confess',s.affection.serial,Date.now()));
 b.points=80;assert(A.canAsk(s,i));assert(!A.offered(s,i));
 b.points=90;A.consider(s,m);assert(A.offered(s,i));
 const serial=s.affection.serial;
 const other=i===0?2:0;s.affection.by[other]??={points:100};s.affection.by[other].points=100;
 assert(A.decide(s,i,'accept',serial,Date.now()));
 assert.equal(A.partner(s),i);assert.equal(A.label(s,other),'挚友');
 assert(!A.decide(s,other,'confess',serial,Date.now()));assert(!A.decide(s,other,'confess',s.affection.serial,Date.now()));
 assert(!A.permitted(s,other,'我喜欢你。'));assert(!A.permitted(s,i,'色情描写'));
 assert.equal(A.partner(new Desk.Engine(e.dump()).s),i);
 assert(A.decide(s,i,'separate',s.affection.serial,Date.now()));A.consider(s,m);
 assert(!A.offered(s,i));assert.equal(A.label(s,i),'挚友');assert(A.canAsk(s,i));
 assert(A.decide(s,i,'confess',s.affection.serial,Date.now()));
 assert(A.decide(s,i,'separate',s.affection.serial,Date.now()));
 delete s.affection.by[other];
}
console.log('PASS 200 actors, per-shift cap, thresholds, no second partner, stale and concurrent confirmations, restart and separation');
const m=s.letters.find(m=>m.who===0);
s.affection.by[0]={points:92};A.consider(s,m);assert(A.offered(s,0));
assert(A.decide(s,0,'friends',s.affection.serial,Date.now()));A.consider(s,m);assert(!A.offered(s,0));
assert(!A.permitted(s,0,'我喜欢你。'));assert(!A.permitted(s,0,'我们已经是恋人了。'));
s.prefs.privacy=true;assert(!A.canAsk(s,0));s.prefs.privacy=false;
console.log('PASS decline, opt-out, content boundary and privacy');
for(let k=0;k<140;k++){
 C.record(s,m,{q:'今天路过温室。'},[{id:0,kind:k===0?'约定':k===1?'取消':k===2?'偏好':'近况',summary:'温室的花有不同的颜色。第'+k+'盆',next:''}],Date.now()+k);
}
const plan=(window=8192)=>JSON.parse(B.plan(correspondence.make(m,'还记得吗？',s),s,m,window));
assert(!plan(0).digest);assert(!plan(131072).digest);
let count=0;
while(plan().digest){
 const packet=plan(),v={...packet.digest,epoch:packet.epoch,text:'我们聊过温室里的花。'};
 assert(!v.context.includes('第2盆'));assert(C.notes(s,0).length>=138);
 assert(B.save(s,m,v));assert(++count<6);
}
assert(count);const packed=plan().context;assert(packed.includes('温室里的花')&&packed.includes('第2盆')&&packed.includes('取消'));
assert(!JSON.parse(B.plan(correspondence.make(s.letters[0],'别的',s),s,s.letters[0],8192)).context.includes('温室里的花'));
assert(!B.valid('验证码是重要信息'));
C.erase(s,m);assert(!s.dialogue.digests);assert(!plan().context.includes('温室里的花'));
console.log('PASS bounded summaries, preference and cancellation protection, no leaked or stale digest');
