const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
const context=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nglobalThis.D=Desk;globalThis.C=crew;',context);
const {D,C}=context;
const stamp=new Date(2026,10,3,23,52).getTime();
let now,engine,s,checks=0;
function ok(expr,why='assertion'){assert.ok(expr,why);checks++}
function reset(raw=null){now=stamp;engine=new D.Engine(raw);s=engine.s}
function send(type,id=0,value,rest={}) {engine.data({type,id,value,...rest},now)}
function pref(key,v){send('pref',0,v,{key})}
function tick(n){engine.tick(n,now+=n*1000)}
function start(minutes=25){pref('minutes',minutes);send('start')}
function go(t){tick(t-s.active.elapsed)}
reset();send('addWork',0,'论文 → 相关工作');start(50);
ok(s.active.work===1);tick(480);ok(s.active.dispatched);go(1080);ok(s.letters[0].who===0);ok(engine.effects.length===1);
send('openMail',1);send('reply',1,'ask');ok(D.textOf(s.letters[0]).thread[2][1].includes('土豆'));
send('reply',1,'further');ok(D.textOf(s.letters[0]).thread.length===5);
go(2400);ok(s.active.returned);const saved=engine.dump();reset(saved);ok(s.active.paused);
tick(145);ok(s.active.elapsed===2400);send('toggle');tick(601);tick(300);ok(s.history.length===1&&s.total===3000&&s.work[0].seconds===3000);ok(s.history[0].kept.includes('椅子'));ok(s.reminder.includes('古米'));send('start');ok(s.active.echo.includes('古米'));
reset();start(50);tick(1080);send('openMail',1);tick(360);ok(s.letters[0].branch==='away');send('reply',1,'late');ok(s.letters[0].late);tick(1600);ok(s.reminder.includes('一分四十秒'));ok(s.stats[D.day(stamp)]===480);ok(s.stats[D.day(stamp+86400000)]===2520);
send('pin',1);ok(s.pinned.length===1);
reset();start(25);tick(1);send('stop');send('stop');ok(s.total===1 && s.history.length===1&&!s.turns[0]);send('rest');tick(150);send('toggle');tick(200);ok(s.rest.left===150);send('toggle');tick(200);ok(!s.rest&&!s.active);
reset();send('invite',2);start(5);tick(200);ok(s.letters[0].who===2);send('stop');const msg=s.reminder;ok(s.history[0].early&&msg.includes(D.station(s.history[0]).end));start(5);ok(s.active.echo===msg);send('quiet',0,'all');tick(150);ok(s.letters.length>=2);
reset();start(240);let peeks=0;
for(let n=0;n<14400;n+=1){tick(1);peeks+=engine.frame(now).events.filter(e=>e.kind==='peek').length}
ok(peeks===2,'backoff after two unattended peeks');ok(s.total===14400);
for(let minutes=5;minutes<=240;minutes++){
  for(let mode=0;mode<3;mode++){
    reset();pref('mode',mode);start(minutes);
    const seen=[],times=s.active.plan.slice();
    for(const t of times){go(t);if(engine.frame(now).events.find(e=>e.kind==='peek'))seen.push(t);
      let l=s.letters[0];if(l)send('openMail',l.id)}
    tick(minutes*60);
    ok(s.history.length===1);
    ok(seen.every((x,i)=>x>=480&&x<=minutes*60-300&&(!i||x-seen[i-1]>=(mode===1?1800:900))));
    ok(seen.length<=(mode===2?5:mode===1?(minutes<15?0:minutes<65?1:minutes<105?2:3):0));
    ok(s.letters.length>=1);
  }
}
reset();
for(let i=0;i<210;i++){start(15);tick(900)}
const count=new Set(s.letters.map(x=>x.who)).size;
ok(count>=190,'broad contact coverage '+count);
ok(C.length===205&&C.filter(c=>!c.chapter).length===200);
for(let i=0;i<C.length;i++) {
  reset();send('invite',i);start(25);tick(540);if(C[i].chapter){ok(s.letters[0].who!==i);continue}
  ok(s.letters[0].who===i);
  const m=s.letters[0];
  if(D.textOf(m).e){send('reply',1,'ask');send('reply',1,'further');ok(m.branch==='further')}
  else{send('reply',1,'joined');ok(m.branch==='joined')}
  tick(1500);ok(s.history[0].timeline.every((x,j,arr)=>!j||arr[j-1].at<=x.at));
}
reset();start(25);send('care',7);tick(245);send('care',7);ok(s.active.aside.length===1);send('extend');ok(s.active.goal===1800);
tick(822);send('suspend',0,'sleep');tick(3000);ok(s.active.elapsed===1067);send('toggle');tick(700);send('stop');ok(s.total===1767);ok(D.valid(s));
assert.throws(()=>new D.Engine('{"schema":1}'));
console.log(JSON.stringify({checks,minutes:'5–240 × 3',automaticUniqueAfter210:count,allContacts:C.length,archiveOnly:C.filter(c=>c.chapter).length,ignoredPeeksIn4h:peeks}));
reset();start(25);send('visit');send('reply',1,'joined');tick(1500);ok(s.letters.length===1,'manual visit absorbed the next nearby slot');
reset();start(90);send('visit');send('reply',1,'joined');tick(1080);ok(s.letters.length===2&&!s.letters[0].notified,'later arrival respects cooldown from voluntary visit');
console.log('PASS manual visit and cooldown');
