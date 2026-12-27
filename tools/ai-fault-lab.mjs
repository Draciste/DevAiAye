import http from 'node:http';
export const faultScenarios=Object.freeze(['normal','false-success','lost-reply','duplicate-delivery','stale-read','truncated','recycled','late-ready','download-cut']);
// Disposable loopback fixture; never forwards traffic to external services.
export async function createFaultLab({scenario='normal'}={}){
 if(!faultScenarios.includes(scenario))throw Error('Unknown fault scenario');
 const ledger={writes:0,value:'original',version:0,requests:0},deliveries=[],timers=new Set();
 const server=http.createServer((q,r)=>{
  r.setHeader('Cache-Control','no-store');
  // No reusable socket whose reset could look like a stale connection to the UA.
  if(scenario==='lost-reply')r.setHeader('Connection','close');
  if(q.url==='/commit'&&q.method==='POST'){q.resume();
   ledger.requests++;
   const attempt=q.headers['x-fixture-attempt'];
   if(deliveries.length<128)deliveries.push({request:ledger.requests,
     attempt:/^[1-9][0-9]{0,8}$/.test(attempt)?Number(attempt):null,committed:scenario!=='false-success'});
   if(scenario!=='false-success'){ledger.writes++;ledger.version++;ledger.value='saved';}if(scenario==='lost-reply'){q.socket.destroy();return;}r.setHeader('Content-Type','application/json');r.end(JSON.stringify({ok:true}));return;}
  if(q.url==='/state'&&q.method==='GET'){r.setHeader('Content-Type','application/json');r.end(JSON.stringify(scenario==='stale-read'?{value:'original',version:0,cached:true}:{...ledger,cached:false}));return;}
  if(q.url==='/records'&&q.method==='GET'){r.setHeader('Content-Type','application/json');r.end(JSON.stringify({records:scenario==='truncated'?[{id:'a'}]:[{id:'a'},{id:'b'}],total:2,truncated:scenario==='truncated'}));return;}
  if(q.url==='/download'&&q.method==='GET'){r.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':scenario==='download-cut'?100:3});r.write('abc');if(scenario==='download-cut'){const t=setTimeout(()=>{timers.delete(t);r.destroy();},20);timers.add(t);}else r.end();return;}
  if(q.url!=='/'||q.method!=='GET'){r.statusCode=404;r.end();return;}
  r.setHeader('Content-Type','text/html; charset=utf-8');r.end(`<!doctype html><meta charset="utf-8"><title>DevAiAye AI fault fixture</title>
  <div id="ready" ${scenario==='late-ready'?'hidden':''}>Ready</div><div id="rows"><span class="row" data-record-id="a" aria-label="120">100</span></div><div id="toast"></div><button id="save">Save</button><button id="recycle">Recycle</button><script>
  let attempt=0;
  document.querySelector('#save').onclick=async()=>{
   const request={method:'POST',headers:{'X-Fixture-Attempt':String(++attempt)}};
   try{
    await fetch('/commit',request);
    ${scenario==='duplicate-delivery'?"await fetch('/commit',request);":''}
    document.querySelector('#toast').textContent='Saved';}catch{document.querySelector('#toast').textContent='Unknown';}};
  document.querySelector('#recycle').onclick=()=>{const row=document.querySelector('.row');
   row.textContent='101';
   row.dataset.recordId='${scenario==='recycled'?'b':'a'}';};
  ${scenario==='late-ready'?"setTimeout(()=>document.querySelector('#ready').hidden=false,160);":''}
  </script>`);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {url:'http://127.0.0.1:'+server.address().port,scenario,oracle:()=>({...ledger,deliveries:deliveries.map(x=>({...x})),truncated:ledger.requests>deliveries.length,
    exactlyOneDeliveryAndWrite:ledger.requests===1&&ledger.writes===1}),async close(){for(const t of timers)clearTimeout(t);server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
