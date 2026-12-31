const fs=require('fs');const {chromium}=require('playwright');
const src=fs.readFileSync('/tmp/art/tex.js','utf8');const i=src.indexOf('const bus=');const P={plum:'#3a0f3f',pink:'#ff7bac',red:'#e8432e',marigold:'#ffc21a',sky:'#8fd6ff',cream:'#fff6e4'};
const end=src.indexOf('};',i)+2;const bus=eval('('+src.slice(i+10,end-1)+')');
let line=bus(1).replace(/<text[\s\S]*?<\/text>/g,'').replace(/fill="[^"]*"/g,'fill="none" stroke="#3a0f3f" stroke-width="3.2"');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1640,height:1480}});
// units: garment coords x1000, x -410..410, y 30..-710
const g=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-410 -30 820 740" width="1640" height="1480"><rect x="-410" y="-30" width="820" height="740" fill="#d9ad72"/>
<g fill="none" stroke="#3a0f3f" stroke-width="2.6" stroke-dasharray="13 8">
<path d="M-76 14C-70 122 70 122 76 14L216 95C222 150 224 200 229 250C226 420 228 520 233 640H-233C-228 520 -226 420 -229 250C-224 200 -222 150 -216 95Z"/>
<path d="M247 105C312 140 338 190 352 254L268 298L262 250Z"/><path d="M-247 105C-312 140 -338 190 -352 254L-268 298L-262 250Z"/></g>
<g stroke="#3a0f3f" stroke-width="2.6" fill="none"><path d="M0 330V600M-9 346L0 330L9 346M-9 584L0 600L9 584"/><path d="M-250 420h16M250 420h-16M-250 540h16M250 540h-16"/><path d="M-225 610H225" stroke="#e8432e" stroke-width="2.6"/></g><g>${line}</g></svg>`;
await p.setContent(`<body style="margin:0">${g}</body>`);await p.screenshot({path:'/tmp/art/pattern.png'});
let t='';for(let k=0;k<=60;k++){const x=k*20;t+=`<path d="M${x} 0V${k%5?22:44}M${x} 100V${k%5?86:72}" stroke="#3a0f3f" stroke-width="${k%5?2.5:4}"/>`;if(k%5==0&&k)t+=`<text x="${x-5}" y="66" text-anchor="end" font-family="Arial" font-weight="700" font-size="34" fill="#3a0f3f">${k/5}</text>`}
await p.setViewportSize({width:1200,height:100});await p.setContent(`<body style="margin:0"><svg width="1200" height="100"><rect width="1200" height="100" fill="#ffc21a"/>${t}</svg></body>`);await p.screenshot({path:'/tmp/art/tape.png'});await b.close()})()
