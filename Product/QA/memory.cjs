const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
process.chdir(require('node:path').join(__dirname,'..'));
const x=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nObject.assign(this,{Desk,Conversation,Life,Assistant,crew,correspondence})',x);
const {Desk,Conversation:C,Life,Assistant,crew,correspondence}=x;
const fixture=new Date(2026,11,19,12).getTime();
let e,now;
const act=(type,id,value,extra={})=>e.data({type,id,value,...extra},now);
const next=(sec=1500)=>{now+=sec*1000;e.tick(sec,now);e=new Desk.Engine(e.dump());act('start')};
function first(i){e=new Desk.Engine();now=fixture;act('invite',i);act('start');act('visit');assert.equal(e.s.letters[0].who,i);return e.s.letters[0]}
function post(m,q,memory){act('online',m.id,{q,a:'那就说好了。',memory})}
function prompt(m,q='上次的事还记得吗？'){return JSON.parse(correspondence.make(m,q,e.s,now)).context}
const patch=(summary,id=0,kind='约定',next='还记得我们约好去看星星吗？')=>({id,kind,summary,next});
for(const i of Life.staff){
 const m=first(i),tag='only'+i+'only';
 post(m,'下次一起去看星星吧。',[patch(tag,0,'约定',tag+'？')]);
 for(let n=0;n<9;n++)post(m,'寒暄'+n,[]);
 next();
 const s=e.s,a=s.active;
 assert(Desk.valid(s));assert(!JSON.stringify(a.timeline).includes(tag));
 if(i===0){
   assert.equal(Assistant.onDuty(a,s.prefs.tone,s),tag+'？');
   assert.equal(Life.aside(s,now),tag+'？');
   act('invite',0);
 }
 act('visit');const other=s.letters[0];
 assert.equal(other.who,i);assert.notEqual(m.id,other.id);
 if(i)assert.equal(Desk.textOf(other,s).src.voice,tag+'？');
 assert(prompt(other).includes(tag));assert(!prompt(other).includes('寒暄'));
 assert(!prompt({who:i?0:1,branch:'',online:[]}).includes(tag));
 assert(!JSON.stringify(a.timeline).includes(tag));
 assert(!C.due(s,i,a));
 const ref=C.notes(s,i)[0];
 post(other,'改到天文台。',[patch('天文台',ref.id)]);
 assert.equal(C.notes(s,i).length,1);assert(!prompt(other).includes(tag));
 assert(!C.greeting(s,a));
 post(other,'取消这个约定。',[patch('取消天文台',C.notes(s,i)[0].id,'取消')]);
 next();
 assert(!C.due(e.s,i,e.s.active));assert(!C.greeting(e.s,e.s.active));
 assert.equal(C.notes(e.s,i)[0].kind,'取消');
 act('eraseOnline',m.id);assert.equal(C.notes(e.s,i).length,0);
}
console.log('PASS 200 actors × restart, proactive recall, topic isolation, amendment, cancellation, source deletion and no timeline leak');
let m=first(0);
post(m,'明天我们一起去甲板。',[patch('明天看星星')]);next();
assert(!C.greeting(e.s,e.s.active));next(86400);assert(C.greeting(e.s,e.s.active));
act('pref',0,true,{key:'privacy'});assert(!C.greeting(e.s,e.s.active));assert(!prompt(m).includes('只属于'));
act('pref',0,false,{key:'privacy'});act('quiet',0,'all');assert(!C.greeting(e.s,e.s.active));
act('forgetLife',0,true);assert(!C.notes(e.s,0).length);assert(!prompt(m).includes('只属于'));
act('forgetLife',0,false);e=new Desk.Engine(e.dump());assert(!C.notes(e.s,0).length);
console.log('PASS relative date, privacy, quiet hours and no resurrection when re-enabling');
m=first(2);post(m,'我喜欢橘子茶。');post(m,'这是我的密码。',[patch('敏感数据')]);
assert.equal(C.notes(e.s,2).length,1);
const old=JSON.parse(e.dump());delete old.dialogue;
e=new Desk.Engine(old);assert.equal(C.notes(e.s,2).length,1);
const id=C.notes(e.s,2)[0].id;act('forgetChat',id);e=new Desk.Engine(e.dump());
assert.equal(C.notes(e.s,2).length,0);assert.equal(e.s.letters[0].online.length,2);
post(m,'下次一起去天文台。');act('mute',2);act('toggle');next();
act('visit');assert.notEqual(e.s.letters[0].who,2);
console.log('PASS legacy local import, plain-text fallback, secret rejection, forget one while keeping chat, muted sender');
m=first(0);post(m,'我想下次吃饭',[patch('下次吃饭')]);
for(let j=0;j<35;j++)post(m,'我喜欢水果'+j,[patch('我喜欢水果'+j,0,'偏好','')]);
assert.equal(C.notes(e.s,0).length,36);assert(prompt(m).includes('下次吃饭'));
assert.equal(JSON.parse(prompt(m)).只属于你和博士的往事.length,36);
act('eraseOnline',0,null,{all:true});assert.equal(C.notes(e.s,0).length,0);
const invalid=JSON.parse(e.dump());invalid.dialogue.by[0]=[{}];assert(!Desk.valid(invalid));
console.log('PASS full notebook in context, including plans, full erasure and snapshot validation');
for(const i of [0,2]){
 const source=first(i);
 post(source,'咱们下班后一起吃饭。',[patch('博士约我下班吃饭',0,'约定','快交班了，去食堂吗？')]);
 now+=1250000;e.tick(1250,now);
 assert(!C.echoes(e.s,source).length);
 now+=150000;e.tick(150,now);
 assert.equal(Desk.textOf(source,e.s).thread.at(-1)[1],'快交班了，去食堂吗？');
 assert(prompt(source).includes('快交班了，去食堂吗？'));
 if(!i)assert.equal(C.greeting(e.s,e.s.active),'快交班了，去食堂吗？');
 post(source,'走吧。',[]);
 assert(!C.greeting(e.s,e.s.active));assert.equal(Desk.textOf(source,e.s).thread.at(-1)[0],'net');
 next(150);assert.equal(C.echoes(e.s,source).length,1);
}
console.log('PASS handover recalls for assistant and visitor, insertion order and no nagging');
m=first(0);post(m,'我家的橘猫叫麦芽，最近学会了开抽屉。');
post(m,'我喜欢三分糖奶茶。');
next();assert(C.greeting(e.s,e.s.active).includes('麦芽'));
assert(prompt(e.s.letters.find(v=>v.id===m.id)).includes('三分糖'));
const n=e.s.active.chatOpening;
act('forgetChat',n);
assert(!C.greeting(e.s,e.s.active));
const newMail={who:0,branch:'',online:[]};
assert(!prompt(newMail).includes('麦芽'));assert(prompt(newMail).includes('三分糖'));
next();assert(C.greeting(e.s,e.s.active).includes('三分糖'));
console.log('PASS independent everyday topics and per-note suppression');
