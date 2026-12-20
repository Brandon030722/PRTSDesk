const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nObject.assign(this,{Life,Desk,crew,Office})',c);
const {Life:L,Desk:D,crew:C,Office:O}=c;
const noon=new Date(2026,11,19,12,6).getTime();
let t,e,s;
function reset(save){e=new D.Engine(save);s=e.s;t=noon}
const doIt=(type,id,value,extra={})=>e.data({type,id,value,...extra},t);
const tick=n=>e.tick(n,t+=1000*n);
const begin=(minutes=25,task=0)=>{s.prefs.minutes=minutes;s.prefs.task=task;doIt('start')};
const goto=k=>tick(O.offset(s.active,k)+1-s.active.elapsed);
const wave=()=>doIt('greet',s.active.office.at(-1).at,0,{shift:s.active.id});
assert.equal(L.staff.length,200);
for(const i of L.staff){
 const route=Array.from({length:24},(_,j)=>L.spot(i,noon+j*3600000));
 assert(new Set(route.map(r=>r.room)).size>=3&&route.some(r=>!r.on)&&route.some(r=>r.on));
}
for(const [,beats] of L.arcs)for(const row of beats)for(const name of row[0].split('/'))assert(L.staff.includes(D.byName(name)),name);
reset();doIt('addWork',0,'NEVER_SEND_SECRET');begin();goto(0);assert.equal(e.effects.length,0);
doIt('promise',1,1);doIt('promise',1,2);
const raw=L.prompt(s,1,46,2);
assert(raw.includes('留个位子')&&!raw.includes('NEVER_SEND_SECRET'));
assert(!L.prompt(s,1,46,1).includes('留个位子'));
const result='古米：刚出锅的。\n阿米娅：我闻到了。';
doIt('lifeExtra',46,'<svg>',{shift:1});assert(!s.active.office[0].extra);
doIt('lifeExtra',46,result,{shift:1});assert(s.active.office[0].extra);
doIt('eraseOnline',0,0,{all:true});assert(!s.active.office[0].extra);
wave();wave();doIt('extend');goto(1);
assert(s.active.office[1].scene.body.includes('蛋黄'));wave();
const mid=e.dump();reset(mid);assert(s.active.paused);doIt('toggle');
goto(3);assert(s.active.office[3].scene.body.includes('台灯'));wave();
tick(1900);assert(s.history[0].endNote.includes('古米'));
reset(e.dump());begin();assert(s.active.opening.includes('加了时间'));goto(0);
assert(s.active.office[0].scene.body.includes('修理费'));assert.equal(s.active.office[0].scene.step,3);
assert.equal(s.life.bonds[0].replied,1);doIt('promise',2,2);assert(L.stage(s,0)>=2);
doIt('quiet',0,'all');assert(!L.prompt(s,2,46,2));assert(!e.brief().office.visit);
doIt('forgetLife',0,true);assert(!s.life.notes.length&&!s.life.enabled);tick(1500);
reset(e.dump());assert(!s.life.notes.length&&!s.life.hours.length);
console.log('PASS 200 staggered schedules, whitelist, 3 conditional handoffs, promise, restart, quiet, opt-out');
reset();begin();e.ambientEnabled=true;goto(0);assert(e.effects.some(ev=>ev.kind==='ambient'));
tick(50);doIt('lifeExtra',46,result,{shift:1});assert(!s.active.office[0].extra);goto(1);
assert(!s.active.office[1].scene.body.includes('蛋黄'));tick(1500);
delete s.life;reset(e.dump());assert(s.life.notes.some(n=>n.key==='waiting'));begin();assert(s.active.opening.includes('取餐'));
const bad=JSON.parse(e.dump());bad.life.threads=[{arc:60,step:1}];assert.throws(()=>new D.Engine(bad));
reset();s.muted=[D.byName('可露希尔')];begin(240);tick(14400);
assert(!s.history[0].office.some(v=>v.scene.pair.includes(s.muted[0])));
for(const minutes of [25,130,240]){
 reset();begin(minutes);tick(minutes*60);
 const vs=s.history[0].office;
 assert.equal(vs.length,new Set(vs.map(v=>v.scene.body)).size);
 console.log({minutes,visits:vs.length,voices:new Set(vs.flatMap(v=>Array.from(v.scene.pair))).size,unique:new Set(vs.map(v=>v.scene.body)).size});
}
reset();const done=new Set();
for(let n=0;n<40;n++){
 t=noon+n*86400000;begin(25,n%8);tick(1500);
 const a=s.history[0];assert(D.valid(s));
 for(const v of a.office)if(v.scene.step===3){assert(v.scene.start<a.id);done.add(v.scene.arc)}
}
assert.equal(done.size,8);assert(L.rhythm(s.life));assert(s.life.hours.length<=24);
console.log('PASS every arc finishes across shifts, bounded habit memory, silence, old saves, late API rejection');
reset();begin();
goto(1);
const candidate=L.staff.find(i=>i>0&&!s.life.recent.includes(i)&&L.spot(i,noon+O.offset(s.active,2)*1000).on);
s.life.bonds[candidate]={met:5,replied:3,last:0,answer:0,kept:0};
goto(2);
const sc=s.active.office[2].scene;
assert.equal(sc.token,L.task[candidate]);assert.equal(s.life.bonds[candidate].returned,1);
reset();begin(130);e.ambientEnabled=true;doIt('quiet',0,'all');goto(0);
assert(!e.effects.length);doIt('quiet',0,'off');tick(5400);
assert(L.screen(s.active));assert(!e.brief().office.visit);
console.log('PASS token callback, default quiet screening and opt-in boundaries');
reset();begin();doIt('promise',1,1);tick(320);
const followups=[6,12,19,22].map(h=>L.aside(s,new Date(2026,11,19,h,12).getTime()));
assert.equal(new Set(followups).size,4);assert(!followups[3].includes('晒'));assert(followups[3].includes('跑道灯'));
console.log('PASS dawn, lunch, dusk and night followups');
