const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const c=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nglobalThis.D=Desk;globalThis.C=crew;globalThis.S=stories;',c);
const {D,C,S}=c;
let t=Date.now(),s,e;
function fresh(save){e=new D.Engine(save);s=e.s}
const act=(type,id,value,key)=>e.data({type,id,value,key},t);
const step=sec=>e.tick(sec,t+=sec*1000);
const buddy=D.byName('德克萨斯'),guest=D.byName('银灰');
const all=new Set();
for(let i=0;i<24;i++)for(const route of [0,1]){
 fresh();act('pref',0,i%8,'task');s.turns[i%8]=Math.floor(i/8);
 act('buddy',buddy);act('start');act('setRoute',0,route);
 step(300);act('setRoute',0,1-route);
 assert.equal(s.active.route,route);step(600);
 const logs=s.active.timeline.filter(l=>l.kind==='buddy');assert.equal(logs.length,1);
 assert(logs[0].title.includes(C[buddy].name));assert.equal(logs[0].text,S[i].options[route].assist);
 all.add(logs[0].text);assert.equal(s.letters[0].who,buddy);
 step(600);assert.equal(s.shared[buddy].times,1);
}
assert.equal(all.size,48);
console.log('PASS all 48 co-worker actions / live route changes until dispatch');
fresh();act('buddy',buddy);act('start');act('mute',buddy);step(1500);assert.equal(s.buddy,-1);
assert(!s.history[0].timeline.some(l=>l.kind==='buddy'));assert(!s.shared[buddy]);assert(!s.letters.some(m=>m.who===buddy));
fresh();act('buddy',buddy);act('invite',guest);act('start');step(1500);assert.equal(s.letters[0].who,guest);
assert.equal(s.shared[buddy].times,1);assert.equal(s.shared[guest].times,1);
fresh();act('buddy',buddy);act('pref',0,5,'minutes');act('pref',0,0,'mode');
for(let i=0;i<3;i++){
 act('start');step(300);assert.equal(s.letters.length,i+1);fresh(e.dump());
 assert.equal(s.shared[buddy]?.times||0,i===2?1:0);
}
assert.deepEqual(s.letters.map(x=>x.who).slice(1).join(','),[buddy,buddy].join(','));
assert.notEqual(s.letters[0].who,buddy,'no automatic re-read');
assert(!s.letters[0].custom?.review);
act('invite',buddy);act('start');step(300);
assert(s.letters[0].custom.review);assert(!s.letters[0].notified);
assert.equal(s.shared[0].times,1);assert.equal(s.total,1200);
fresh();act('buddy',buddy);act('pref',0,240,'minutes');act('start');step(14400);
assert.equal(s.shared[buddy].times,1);assert.equal(s.shared[0].times,1);
assert.equal(s.shared[buddy].last,1);
fresh(e.dump());act('start');step(1);act('stop');
assert.equal(s.shared[buddy].times,1);assert.equal(s.turns[0],1);
console.log('PASS invite priority, mute, no automatic re-read, 3×5m carry across restarts, 4h once per shift, false starts');
