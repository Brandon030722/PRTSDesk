const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const c=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nglobalThis.D=Desk;globalThis.C=crew;globalThis.A=DeskNotes;',c);
const {D,C,A}=c;
let t=new Date(2026,10,25,23,42,12).valueOf(),e,s;
function reset(v){e=new D.Engine(v);s=e.s}
function doIt(type,id=0,value,key){e.data({type,id,value,key},t)}
function pref(key,v){doIt('pref',0,v,key)}
function tick(dt){t+=dt*1e3;e.tick(dt,t)}
reset();
const now=t;
const end=D.untilTime('0008',now);
assert.equal(end-now,1548000);assert.equal(D.untilTime('24:30',now),0);assert.equal(D.untilTime('23:47',now),0);
e.data({type:'start',until:now-5},now);assert(!s.active);
e.data({type:'start',until:end},now);
doIt('quiet',0,'5');const before=e.version;tick(299.99);assert(e.brief().quiet);tick(.1);assert(!e.brief().quiet&&e.version>before&&s.active.hush===0);
doIt('care',1);const line=A.latest(s.active).join('');tick(95);assert(line!==A.latest(s.active).join(''));
doIt('visit');const first=s.letters[0];doIt('reply',first.id,'defer');assert(first.deferred&&first.branch==='away'&&first.read);
tick(2000);assert(s.history[0].endNote.includes('杯子'));
doIt('start');assert(s.active.familiar);doIt('care',1);assert(!line.includes(A.latest(s.active)[1]));
const good=e.dump();
const tests=[v=>v.active.plan=null,v=>v.active.timeline=[],v=>v.active.route=42,v=>v.active.task=59,v=>v.history[0].timeline=[null],v=>v.prefs.task=8,v=>v.stars=null,v=>v.stats=null,v=>v.letters[0].who=C.length+1,v=>v.letters[0].online=[null],v=>v.prefs.scale=-1,v=>v.rest={},v=>v.total='45',v=>v.prefs.minutes=241,v=>v.queue=C.length];
for(const bad of tests){const v=JSON.parse(good);bad(v);assert.throws(()=>new D.Engine(v))}
console.log('PASS clock, note memory, quiet expiry, defer, corrupted files',tests.length);
reset();
let credited=0,restored=0;const start=performance.now();
const set=new Set();
for(let i=0;i<730;i++){
 pref('minutes',[25,50,90,65][i%4]);pref('task',i%8);pref('mode',i%3);doIt('setRoute',0,i%2);
 if(i%3===0)doIt('addWork',0,'工作 '+i);
 doIt('start');
 const a=s.active;
 doIt('care',i%8);const id=a.id;
 assert(a.id===i+1);
 if(i%7===0)doIt('extend');
 if(i%11===0)doIt('visit');
 if(i%13===0)doIt('quiet',0,'all');
 tick(100);
 if(i%23===0){reset(e.dump());restored++;assert(s.active.paused);tick(900);assert.equal(s.active.elapsed,100);doIt('toggle')}
 const target=(i%15===0? Math.floor(a.goal*.65):a.goal);
 for(let j=100;j<target;j+=60){
   tick(Math.min(60,target-j));
   const m=D.currentMail(s);
   if(m&&i%4!==2){doIt('openMail',m.id);if(D.textOf(m).e&&i%2===0){doIt('reply',m.id,'ask');doIt('reply',m.id,'further')}else doIt('reply',m.id,i%4===3?'defer':'joined')}
 }
 if(s.active)doIt('stop');
 credited+=target;
 assert.equal(s.history[0].id,id);
 assert.equal(s.total,credited);
 assert.equal(s.history[0].elapsed,target);
 assert(s.history[0].timeline.every((u,k,ar)=>!k||ar[k-1].at<=u.at));
 if(i%3===0)doIt('checkWork',s.work[0].id);
 if(i%2===1)t+=17*3600000;
 if(i%40===0)assert(D.valid(s));
 e.effects.length=0;
}
for(const m of s.letters){set.add(m.who);assert(!C[m.who].chapter);assert(m.branch);assert(D.textOf(m).thread.length>=2)}
assert.equal(s.total,Object.values(s.stats).reduce((x,y)=>x+y,0));assert.equal(s.history.length,730);assert.equal(set.size,200);
const dump=e.dump();
reset(dump);
console.log(JSON.stringify({shifts:s.history.length,restarts:restored+1,letters:s.letters.length,distinct:set.size,days:Object.keys(s.stats).length,seconds:credited,fileKB:Math.round(Buffer.byteLength(dump)/1024),ms:Math.round(performance.now()-start)}));
