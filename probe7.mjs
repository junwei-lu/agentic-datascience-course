import puppeteer from 'puppeteer-core';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE='http://localhost:4321/agentic-datascience-course';
const browser=await puppeteer.launch({executablePath:CHROME,headless:'new',args:['--no-sandbox']});
const page=await browser.newPage();
await page.setViewport({width:412,height:823,deviceScaleFactor:1.75,isMobile:true});
await page.goto(`${BASE}/units/d/d4/`,{waitUntil:'networkidle0'});
const info=await page.evaluate(()=>{
  const jd=document.querySelector('.jdots');
  const sr=document.querySelector('.strip-right');
  const cs=getComputedStyle(jd);
  return {jdRect:jd.getBoundingClientRect(), srRect:sr.getBoundingClientRect(), display:cs.display, lineHeight:cs.lineHeight, fontSize:cs.fontSize, alignItems:cs.alignItems, childCount:jd.children.length, srChildren:[...sr.children].map(c=>({cls:c.className,h:Math.round(c.getBoundingClientRect().height),hidden:c.hidden}))};
});
console.log(JSON.stringify(info,null,1));
await browser.close();
