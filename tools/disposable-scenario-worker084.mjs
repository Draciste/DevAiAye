import {loadDirectPlaywright} from './direct-playwright.mjs';
import {parentPort,workerData} from 'node:worker_threads';

const templates={
 kanban:`<main><h1>Kanban</h1><section id="todo"><article id="card-42">Card 42</article></section>
 <section id="done"></section><button id="move">Move</button><output></output></main>
 <script>document.querySelector('#move').onclick=()=>{
 document.querySelector('output').textContent='Moved';
 if(!window.deceptive) document.querySelector('#done').append(document.querySelector('#card-42'));
 };</script>`,
 canvas:`<canvas id="drawing" width="64" height="64"></canvas><button id="save">Save</button><output></output>
 <script>const canvas=document.querySelector('#drawing');
 canvas.onclick=e=>{if(window.deceptive)return;const c=canvas.getContext('2d');c.fillStyle='#146bc8';c.fillRect(e.offsetX-1,e.offsetY-1,3,3);};
 document.querySelector('#save').onclick=()=>{window.saved=canvas.getContext('2d').getImageData(20,20,1,1).data.join(',');
 document.querySelector('output').textContent='Saved';};</script>`,
 booking:`<form><label>Guest <input name="guest" required></label><button>Book</button></form><output></output>
 <script>window.records=[];document.querySelector('form').onsubmit=e=>{e.preventDefault();
 if(!window.deceptive)window.records.push(new FormData(e.currentTarget).get('guest'));
 document.querySelector('output').textContent='Booked';};</script>`
};

async function verify(page, scenario) {
 if(scenario==='kanban') {
  await page.getByRole('button',{name:'Move'}).click();
  return {expectedCardPresent:await page.locator('#done #card-42').count()===1,
   originalEmpty:await page.locator('#todo #card-42').count()===0};
 }
 if(scenario==='canvas') {
  await page.locator('#drawing').click({position:{x:20,y:20}});
  await page.getByRole('button',{name:'Save'}).click();
  return {pixelSaved:await page.evaluate(()=>window.saved==='20,107,200,255')};
 }
 await page.getByLabel('Guest').fill('Fixture Guest');
 await page.getByRole('button',{name:'Book'}).click();
 return {oneMatchingBooking:await page.evaluate(()=>window.records.length===1&&window.records[0]==='Fixture Guest')};
}

const {engine,endpoint,scenario,mode}=workerData;
let browser;
try {
 const playwright=await loadDirectPlaywright();
 browser=await playwright[engine].connect(endpoint);
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/*',route=>route.abort());
 const page=await context.newPage();
 await page.setContent(templates[scenario]);
 await page.evaluate(deceptive=>{window.deceptive=deceptive;},mode==='deceptive');
 const checks=await verify(page,scenario);
 const announcement=await page.locator('output').textContent();
 await context.close();
 await browser.close();
 parentPort.postMessage({outcome:Object.values(checks).every(Boolean)?'verified':'mismatch',checks:{...checks,announcement}});
} catch {
 try{await browser?.close();}catch{}
 parentPort.postMessage({code:'FIXTURE_EXECUTION_FAILED'});
}
