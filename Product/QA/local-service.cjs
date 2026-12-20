// No outside service and no credentials. Count requests at the receiver as well as at the app.
const http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const urls=[];
const server=http.createServer((req,res)=>{
 let s='';req.setEncoding('utf8');req.on('data',x=>s+=x);
 req.on('end',()=>{
   urls.push(req.url);
   assert.notEqual(req.url,'/moved');
   assert.equal(req.method,'POST');assert(!req.headers.authorization);assert(!s.includes('LOCAL_TASK_NEVER_FOR_MODEL'));
   const payload=JSON.parse(s);
   assert.equal(payload.messages.length,2);assert.equal(payload.model,'test-model');
   const [system,user]=payload.messages;
   assert.equal(system.role,'system');assert.equal(user.role,'user');
   assert.equal(payload.stream,false);
   if(req.url.startsWith('/overflow/')){
     const compressed=system.content.startsWith('整理私人对话'),data=JSON.parse(user.content);
     if(!compressed&&!data.本信较早对话纪要){res.writeHead(400);res.end('{"error":"context_length_exceeded"}');return}
     res.end(JSON.stringify({choices:[{message:{content:compressed?'前情已整理，博士正在核对容量。':'收到。'}}]}));return;
   }
   if(req.url.startsWith('/digest/')){
     const compact=system.content.startsWith('整理私人对话'),data=JSON.parse(user.content);
     assert.equal(payload.max_tokens,compact?768:1024);
     if(compact){assert(data.新增.length);assert(!user.content.includes('<svg'))}
     else {assert(data.本信较早对话纪要.includes('青柠纪要'));assert(user.content.includes('记录 60 青柠'))}
     res.end(JSON.stringify({choices:[{message:{content:compact?'青柠纪要。博士想养小猫。':'测试回复。'}}]}));return;
   }
   if(system.content.includes('整理一封旧信')){
     assert.equal(payload.max_tokens,1800);
     const data=JSON.parse(user.content);
     assert(data.人名&&data.经过&&data.自由对话);
     assert(!user.content.includes('<svg'));
     assert.deepEqual(data.自由对话,[['一起读纸条吧。','好呀。']]);
     const memory=[{id:0,kind:'经历',summary:'我留了张试验纸条。',next:'博士，看看这张纸条？',choice:'打开看看',start:'我把它摊开。',end:'这张是星图。',later:'我又标了几颗星。'}];
     res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({reply:'已读',memory})}}]}));return;
   }
   assert.equal(payload.max_tokens,req.url.startsWith('/life/')?260:1024);
   if(req.url.startsWith('/life/')){
     const c=JSON.parse(user.content);
     assert(c.时段 && c.当班 && c.对话双方.length===2 && !s.includes('一起坐坐？'));
     res.end(JSON.stringify({choices:[{message:{content:c.对话双方.map(p=>p.姓名+'：测试续句').join('\n')}}]}));return
   }
   assert(system.content.includes('首席助理')&&system.content.includes('最多 400 字'));
   const context=JSON.parse(user.content);
   assert.equal(context.发信人,'阿米娅');assert.equal(context.博士刚说,'一起坐坐？');
   assert(context.原话);
   const memories=context.只属于你和博士的往事;
   if(urls.length===1||urls.length===23)assert.equal(memories.length,0);
   else assert.equal(memories[0].内容,'博士想和我坐一会儿');
   assert(!s.includes('INTERNAL_DISCARDED'));
   if(urls.length===1){
     const msg={reply:'测试回复。',memory:[{id:0,kind:'约定',summary:'博士想和我坐一会儿',next:'博士，您身边还空着吗？',reasoning:'INTERNAL_DISCARDED'}]};
     assert.equal(context.本信经过.length,2);res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(msg)}}]}));return;
   }
   const spoken=context.本信经过.filter(x=>x.说话人);
   assert.deepEqual(spoken.slice(0,2).map(x=>x.说话人),['博士','阿米娅']);
   assert(spoken[0].内容.includes('吃') && spoken[1].内容.includes('土豆'));
   const recent=spoken.slice(2);
   // The three error responses never enter the thread. History is cleared before the window test.
   const sent=urls.length-1;
   const successes=sent===22?0:sent-Math.min(3,Math.max(0,sent-1));
   assert.equal(recent.length,2*Math.min(6,successes));
   recent.forEach((line,i)=>{
     assert.equal(line.说话人,i%2?'阿米娅':'博士');
     assert(i%2?line.内容.startsWith('测试回复'):line.内容==='一起坐坐？');
   });
   if(req.url.includes('/redirect/')){res.writeHead(307,{Location:'/moved'});res.end();return}
   if(req.url.includes('/invalid/')){res.end('{"messages":[]}');return}
   if(req.url.includes('/denied/')){res.writeHead(401);res.end();return}
   if(urls.length===23){
     const start='测试回复。<svg onload=abc>\n';
     const final=start+'文'.repeat(399-start.length)+'完';
     const message={role:'assistant',content:[{type:'text',text:'```text\n'},{type:'text',text:final+'\n```'}],
       reasoning_content:'PRIVATE',tool_calls:[{type:'function',function:{name:'unused',arguments:'PRIVATE'}}]};
     res.end(JSON.stringify({choices:[{message}],usage:{total_tokens:600}}));return
   }
   res.setHeader('content-type','application/json');res.end(JSON.stringify({choices:[{message:{content:'测试回复。<svg onload=abc> / **纯文字**'}}],usage:{total_tokens:52}}));
 });
});
server.listen(0,'127.0.0.1',()=>{
 const url='http://127.0.0.1:'+server.address().port;
 const app=spawn('QA/run.sh',['--loopback'],{env:{...process.env,LOCAL_STORY_MOCK:url},stdio:'inherit',timeout:30000});
 app.on('exit',code=>{server.close();assert.equal(code,0);assert(urls.length>23);console.log('Receiver verified requests',urls)});
});
