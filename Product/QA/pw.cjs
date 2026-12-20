const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PRTS_PLAYWRIGHT_MODULE||'playwright');
process.chdir(path.resolve(__dirname,'..'));
const browser=()=>chromium.launch({headless:true,executablePath:process.env.PRTS_CHROMIUM||undefined});
const url=name=>pathToFileURL(path.resolve('Build/Pages/'+name+'.html')).href;
const boot=async(b,name='hud',opts={})=>{
 const p=await b.newPage({viewport:name==='hud'?{width:330,height:108}:{width:1024,height:682},deviceScaleFactor:name==='hud'?3:1,...opts});
 p.on('pageerror',e=>{console.error('page error',e);process.exitCode=1});
 await p.goto(url(name));return p;
};
const snap=async(p,name,clip)=>{await p.waitForTimeout(510);await p.screenshot({path:'Review/'+name+'.png',omitBackground:true,clip})};
module.exports={fs,path,browser,boot,url,snap};
