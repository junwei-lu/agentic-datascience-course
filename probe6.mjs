import puppeteer from 'puppeteer-core';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE='http://localhost:4321/agentic-datascience-course';
const path=process.argv[2]||'/units/d/d4/';
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox']});
const page=await browser.newPage();
const client=await page.createCDPSession();
await client.send('Emulation.setCPUThrottlingRate',{rate:6});
await page.setViewport({width:412,height:823,deviceScaleFactor:1.75,isMobile:true});
await page.evaluateOnNewDocument(()=>{
  window.__h=[];
  const grab=()=>{
    const strip=document.querySelector('.top-strip');
    const jd=document.querySelector('.strip-right');
    const hdr=document.querySelector('.lesson-header');
    const grid=document.querySelector('.lesson-grid');
    const r=(e)=>e?{t:Math.round(e.getBoundingClientRect().top),h:Math.round(e.getBoundingClientRect().height)}:null;
    window.__h.push({t:Math.round(performance.now()),strip:r(strip),sright:r(jd),hdr:r(hdr),grid:r(grid)});
    requestAnimationFrame(grab);
  };
  requestAnimationFrame(grab);
});
await page.goto(`${BASE}${path}`,{waitUntil:'load'});
await new Promise(r=>setTimeout(r,4000));
const h=await page.evaluate(()=>window.__h);
// compress on strip.h change
let last=null;
for(const e of h){ const key=JSON.stringify([e.strip,e.sright,e.hdr?.t,e.grid?.t]); if(key!==last){ console.log(JSON.stringify(e)); last=key; } }
await browser.close();
