const {browser,boot,snap}=require('./pw.cjs');
async function mount(b,opts={},hour=22){
 const p=await boot(b,'desk',opts);
 await p.evaluate(h=>{
  window.now=new Date(2026,11,19,h,12).getTime();
  window.testMode=true;
  loadDesk(null);
  window.nativeStub={host:'',model:'',used:0,hasKey:false};
  window.testBridge=(cmd)=>{
    if(['hideDesk','moveWindow'].includes(cmd.type))return;
    window.fakeCommand=cmd;
    if(cmd.type.startsWith('api')||cmd.type==='export')return;
    const f=JSON.parse(operate(JSON.stringify(cmd),0,now));
    DutyView.receive(f,JSON.parse(snapshotDesk()),nativeStub);
  };
  window.tick=n=>{
    now+=n*1000;const f=JSON.parse(operate(null,n,now));DutyView.receive(f,JSON.parse(snapshotDesk()),nativeStub);
  };
  window.getData=()=>JSON.parse(snapshotDesk());
  window.showPage=(key)=>DutyView.receive(JSON.parse(operate(null,0,now)),getData(),nativeStub,key);
  showPage('home');
 },hour);
 await p.waitForLoadState('load');
 return p;
}
module.exports={mount,snap,browser};
