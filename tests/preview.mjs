import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.env.SOFTWARE_GL?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:['--enable-gpu']});
const page=await browser.newPage({viewport:{width:1366,height:840},reducedMotion:'reduce'});
const errors=[];page.setDefaultTimeout(8000);
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels'))errors.push(m.text())});
const shot=async n=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));await page.screenshot({path:'dist/'+n+'.png'});console.log(n)};
try{
await page.addInitScript(()=>{
 window.pads=[];window.buzzes=[];
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.pads});
});
await page.goto(pathToFileURL(process.cwd()+'/dist/Nacre.html').href);
await shot('Nox');
await page.click('#run');await page.click('#lunge');await page.click('#bite');
assert.equal(await page.getAttribute('#run','aria-pressed'),'true');
await page.click('#run');await page.waitForTimeout(620);await page.click('#idle');
await page.getByText('Profil',{exact:true}).click();await shot('Profil');
await page.getByText('Dessus',{exact:true}).click();await shot('Dessus');
for(const name of ['Braise','Silex','Volt','Nox']){
 await page.locator('#roster').getByText(name).click();assert.equal(await page.locator('h1').textContent(),name);
}
await page.click('#fx');await page.click('#fx');
await page.locator('#views button').first().click();
await page.setViewportSize({width:390,height:844});await shot('Mobile');
await page.setViewportSize({width:1366,height:840});
await page.click('#mode');
const pads=async (n,keys=[])=>{
 await page.evaluate(([n,keys])=>{window.pads=Array.from({length:n},(_,i)=>({connected:true,index:i,axes:[0,0],vibrationActuator:{playEffect:(type,o)=>{window.buzzes.push([i,o.duration]);return Promise.resolve()}},buttons:Array.from({length:16},(_,b)=>({pressed:keys.includes(b)}))}))},[n,keys]);
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r())));
};
await pads(3,[0]);await pads(3);assert.equal(await page.locator('#seats>div').count(),3);
await pads(3,[9]);await pads(3);await shot('Arene');
assert.equal(await page.locator('#status span').count(),3);
await pads(3,[0]);await pads(3);
assert.deepEqual(await page.evaluate(()=>[...new Set(buzzes.map(b=>b[0]))].sort()),[0,1,2],'chaque manette vibre avec son dragon');
// Leaving in the middle of the action must not freeze effects behind the lobby.
const violet=async()=>{
 const png=(await page.screenshot()).toString('base64');
 return page.evaluate(async data=>{
  const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
  const c=Object.assign(document.createElement('canvas'),{width:image.width,height:image.height}).getContext('2d');c.drawImage(image,0,0);
  const {data:px}=c.getImageData(0,0,image.width,image.height);let n=0;
  for(let i=0;i<px.length;i+=4)if(Math.abs(px[i]-139)<5&&Math.abs(px[i+1]-77)<5&&px[i+2]>250)n++;
  return n;
 },png);
};
await page.waitForTimeout(900);await pads(3,[0]);await pads(3);await page.waitForTimeout(150);await pads(3,[8]);await pads(3);
await page.waitForSelector('#lobby:not([hidden])');
assert.equal(await violet(),0,'tir figé derrière le salon');
// Vibration switch: Enter still starts the game after a mouse click.
await page.click('#buzz');assert.equal(await page.getAttribute('#buzz','aria-pressed'),'false');
await page.evaluate(()=>{buzzes.length=0});await page.keyboard.press('Enter');await page.waitForSelector('#lobby',{state:'hidden',timeout:4000});
await pads(3,[0]);await pads(3);assert.equal(await page.evaluate(()=>buzzes.length),0);
await pads(2);
await page.waitForSelector('#notice:not([hidden])');assert.match(await page.locator('#notice h2').textContent(),/déconnectée/);
await page.click('#back');await pads(4,[0]);await pads(4);assert.equal(await page.locator('#seats>div').count(),4);
await page.click('#start');await shot('Quatre');await page.keyboard.press('Escape');
await pads(0);
for(const key of ['KeyF','KeyK']){
 await page.keyboard.press(key);
}
await page.waitForSelector('#seats>div:nth-child(2)',{timeout:4000});
assert.equal(await page.locator('#seats>div').count(),2);
await page.click('#start');await page.keyboard.down('KeyD');await page.keyboard.down('KeyF');
await page.waitForSelector('#notice:not([hidden])',{timeout:20000});await page.keyboard.up('KeyD');await page.keyboard.up('KeyF');
assert.match(await page.locator('#notice h2').textContent(),/gagne/);
await page.click('#again');assert.equal(await page.locator('#status span').count(),2);
await page.click('#mode');await page.click('#mode');await page.waitForSelector('#viewer:not([hidden]) h1',{timeout:4000});
await page.evaluate(()=>{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{throw new DOMException('refus','SecurityError')}})});
await page.click('#mode');await page.waitForSelector('#padError:not([hidden])',{timeout:4000});
assert.equal(await page.locator('#seats>div').count(),2);
await page.locator('#seats button[aria-label^="Retirer"]').last().click();
await page.locator('#seats button[aria-label^="Retirer"]').last().click();
await page.keyboard.press('KeyF');
await page.waitForSelector('#seats>div:first-child',{timeout:4000});await page.click('#start');await page.waitForTimeout(300);
assert.equal(await page.locator('#status span').count(),1);assert.equal(await page.locator('#notice').isHidden(),true);
assert.deepEqual(errors,[]);console.log('Navigation, 2 claviers, 3 et 4 manettes simulées, déconnexion, combat, revanche OK');
await page.goto('about:blank');
await page.setViewportSize({width:1680,height:890});
await page.setContent(`<!doctype html><meta charset="utf-8"><style>
body{background:radial-gradient(ellipse at 30% 50%,#343351,transparent 58%),radial-gradient(ellipse at 80% 34%,#252742,#0d0e1e 74%);margin:0;color:#fcf9ff;font-family:'Segoe UI',sans-serif}
header,footer{margin:0 62px;display:flex;align-items:center;justify-content:space-between}
header{height:133px;border-bottom:1px solid #ffffff2b}
strong{font:normal 68px Georgia;letter-spacing:-.03em}
span,footer{letter-spacing:.23em;font-size:16px;text-transform:uppercase}
header span{color:#cbbaff}em{font:italic 28px Georgia;color:#b9b8cb;margin-left:32px}
section{display:flex;height:652px;align-items:center}
iframe{border:0;width:52%;height:100%}iframe+iframe{width:48%}
footer{height:93px;border-top:1px solid #ffffff2b;color:#d4d0e5}
footer div{width:50%;text-align:center}i{font-style:normal;color:#a78bec}
</style>
<header><div><strong>Nox</strong><em>Dragon de la nuit</em></div><span>Nacre &nbsp; / &nbsp; 01</span></header>
<section><iframe></iframe><iframe></iframe></section>
<footer><div><i>01</i> &nbsp; Profil</div><div><i>02</i> &nbsp; Vue du dessus</div></footer>`);
const src=readFileSync('dist/Nacre.html','utf8');
await page.evaluate(html=>Promise.all([...document.querySelectorAll('iframe')].map((frame,i)=>new Promise(resolve=>{
 frame.onload=()=>{const doc=frame.contentDocument;doc.querySelectorAll('#views button')[i+1].click();doc.documentElement.style.colorScheme='normal';doc.body.style.background='transparent';doc.querySelector('header').hidden=true;doc.querySelector('#viewer').hidden=true;resolve()};
 frame.srcdoc=html;
}))),src);
await shot('Nox-deux-vues');
assert.deepEqual(errors,[]);
}finally{console.log('Erreurs',errors);await browser.close()}
