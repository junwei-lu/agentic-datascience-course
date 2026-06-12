import puppeteer from 'puppeteer-core';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = 'http://localhost:4321/agentic-datascience-course';
const path = process.argv[2] || '/units/d/d4/';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const client = await page.createCDPSession();
await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await client.send('Network.enable');
await client.send('Network.setCacheDisabled', { cacheDisabled: true });
// Lighthouse mobile default throttling: 150ms RTT, 1.6Mbps down
await client.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: (1.6*1024*1024)/8, uploadThroughput: (750*1024)/8,
});
await page.setViewport({ width: 412, height: 823, deviceScaleFactor: 1.75, isMobile: true });
await client.send('DOM.enable');
await client.send('Tracing.start', {
  categories: 'loading,devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame',
  transferMode: 'ReturnAsStream',
});
await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
await new Promise(r=>setTimeout(r,3500));
const events = [];
client.on('Tracing.dataCollected', (d) => events.push(...d.value));
await new Promise(async (resolve) => { client.on('Tracing.tracingComplete', resolve); await client.send('Tracing.end'); });

const shifts = events.filter(e => e.name === 'LayoutShift' && e.args?.data);
let total=0;
const nodeHits = new Map();
for (const s of shifts) {
  const d = s.args.data;
  if (d.had_recent_input) continue;
  total += d.score || 0;
  for (const n of (d.impacted_nodes||[])) {
    const id = n.node_id;
    const old = n.old_rect, nw = n.new_rect; // [x,y,w,h]
    if (!nodeHits.has(id)) nodeHits.set(id, { id, cum:0, samples:[] });
    const rec = nodeHits.get(id);
    rec.cum += (d.score||0);
    if (rec.samples.length<3) rec.samples.push({ score:(d.score||0).toFixed(4), oldY: old?.[1], newY: nw?.[1], h: old?.[3]+'->'+nw?.[3] });
  }
}
console.log('PATH', path, 'CLS(trace)=', total.toFixed(4), 'shift-events=', shifts.length);
const top = [...nodeHits.values()].sort((a,b)=>b.cum-a.cum).slice(0,8);
for (const t of top) {
  let desc='?';
  try { const r = await client.send('DOM.describeNode', { backendNodeId: t.id }); const nn=r.node;
    desc = nn.nodeName.toLowerCase();
    const attrs = nn.attributes||[]; for(let i=0;i<attrs.length;i+=2){ if(attrs[i]==='id')desc+='#'+attrs[i+1]; if(attrs[i]==='class')desc+='.'+attrs[i+1].split(' ').slice(0,3).join('.'); }
  } catch(e){ desc='(node gone: '+e.message.slice(0,30)+')'; }
  console.log(`\n  cumScore=${t.cum.toFixed(4)} backendNodeId=${t.id} ${desc}`);
  for (const s of t.samples) console.log(`     ${JSON.stringify(s)}`);
}
await browser.close();
