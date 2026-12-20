const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
process.chdir(require('node:path').join(__dirname,'..'));
const x=vm.createContext({});
vm.runInContext(['catalog','assistant','life','domain'].map(k=>fs.readFileSync('UI/'+k+'.js','utf8')).join('\n')+'\nObject.assign(this,{Desk,crew,encore,extras,correspondence})',x);
const {Desk,crew,encore,extras,correspondence}=x;
const now=new Date(2026,11,20,12,0).getTime();
const delivered=new Set();
let checks=0;
const context=m=>JSON.parse(JSON.parse(correspondence.make(m,'后来怎么样？')).context);
for(const [i,person] of crew.entries()){
  if(person.chapter)continue;
  for(const custom of [null,...(encore[person.name]?[encore[person.name]]:[])]){
    const src=custom||person,extra=custom?.extra||extras[person.name];
    const e=new Desk.Engine(),send=(type,id,value)=>e.data({type,id,value},now);
    send('invite',i);send('start');send('visit');
    const m=e.s.letters[0];
    assert.equal(m.who,i);
    m.custom=custom;
    for(const [branch,facts] of Object.entries({joined:[src.joined],away:[src.away],ask:[extra.ask,extra.reply],further:[extra.ask,extra.reply,extra.last]})){
      const record=context({...m,branch}),messages=record.本信经过.map(line=>line.内容||line.博士做了什么||line.发生的事);
      assert.equal(record.原话,src.voice);
      for(const sentence of [src.joined,src.away,extra.ask,extra.reply,extra.last,extra.back]){
        assert.equal(messages.includes(sentence),facts.includes(sentence),person.name+' '+branch);
      }
      checks++;
    }
    send('reply',m.id,'defer');
    assert.equal(m.branch,'away');
    send('reply',m.id,'late');
    assert(m.lateReply && m.lateReply===src.lateReply,person.name);
    const before=e.dump();
    send('reply',m.id,'late');assert.equal(before,e.dump());
    const saved=new Desk.Engine(before).s.letters[0];
    assert.deepEqual(context(saved).本信经过.at(-1),{说话人:person.name,内容:src.lateReply});
    assert(!delivered.has(src.lateReply));delivered.add(src.lateReply);
    send('online',m.id,{q:'还有呢？',a:'这句在补回信之后。'});
    assert.equal(context(m).本信经过.at(-1).内容,'这句在补回信之后。');
  }
}
assert.equal(delivered.size,399);
console.log('PASS',checks,'independent outcomes,',delivered.size,'unique delayed replies, saved order and follow-up attribution');
const e=new Desk.Engine(),s=e.s,seen=new Set();
for(let n=0;n<5;n++){
 s.seen[0]=n;s.encounters[0]=n;
 e.data({type:'invite',id:0},now);e.data({type:'start'},now);e.data({type:'visit'},now);
 const m=s.letters[0];
 assert.equal(m.who,0);assert(Desk.textOf(m).e);
 for(const branch of ['ask','further'])e.data({type:'reply',id:m.id,value:branch},now);
 assert.equal(m.branch,'further');seen.add(Desk.textOf(m).e.back);
 e.tick(1500,now+1500000);delete s.later[0];
}
assert.equal(seen.size,5);
console.log('PASS meal and four assistant visits with questions and distinct endings');
