const {fs,browser}=require('./pw.cjs');
(async()=>{const b=await browser();try{
 const p=await b.newPage({viewport:{width:1024,height:1024}});
 const source=fs.readFileSync('Art/amiya-portrait.png').toString('base64');
 await p.setContent(`<style>
 body{margin:0;display:grid;place-items:center}
 main{width:834px;height:834px;position:absolute;top:95px;left:95px;display:grid;place-items:center;box-shadow:0 15px 25px #0003,inset 0 0 0 3px #deffff8c,inset 0 7px 6px #fff6,inset 0 -12px 12px #02213b91;border-radius:23%;
 background:radial-gradient(ellipse at 36% 0%,#d5ffff69,transparent 74%),radial-gradient(ellipse at 52% 91%,#30b4c9a6,transparent 63%),linear-gradient(138deg,#167998,#194260 34%,#091c38 62%,#0a2c48)}
 main:before{content:'';position:absolute;inset:3% 1.5% 45% 1.5%;border-radius:188px 188px 43% 26%;background:linear-gradient(170deg,#b9f4ff57,transparent)}
 main{overflow:hidden}
 img{position:absolute;bottom:0;width:94%;height:auto;filter:drop-shadow(1px 8px 16px #07193499)}
 </style><main><img alt="" src="data:image/png;base64,${source}"></main>`);
 await p.locator('img').evaluate(img=>img.decode());
 await p.screenshot({path:'Art/DeskIcon.png',omitBackground:true});
}finally{await b.close()}})();
