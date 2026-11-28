import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {createServer} from 'node:http';

// The provider receives this one-use endpoint only in its Node-side run-code.
// The original Page emits the event. The website never receives the nonce.
export async function openBootstrapCloseWitness(){
 const route='/'+randomUUID();
 let receipt,notify;
 const received=new Promise(resolve=>{notify=resolve;});
 const server=createServer({maxHeaderSize:2048},(request,response)=>{
  const valid=!receipt&&request.method==='POST'&&request.url===route
   &&request.headers['transfer-encoding']===undefined
   &&[undefined,'0'].includes(request.headers['content-length']);
  if(valid){
   receipt={state:'closed',scope:'Playwright Page',evidence:'original-page-close-event',receiptObservedAtUTC:new Date().toISOString()};
   notify();
  }
  response.writeHead(valid?204:404,{Connection:'close'}).end();
 });
 server.maxConnections=4;
 server.setTimeout(1500,socket=>socket.destroy());
 const close=async()=>{
  if(!server.listening)return;
  const done=new Promise(resolve=>server.close(resolve));
  server.closeAllConnections();
  await done;
 };
 // The CLI socket can finish before an already queued witness POST arrives.
 const waitForReceipt=async()=>{
  if(receipt)return;
  let timer;
  try{await Promise.race([received,new Promise(resolve=>{timer=setTimeout(resolve,200);})]);}
  finally{clearTimeout(timer);}
 };
 try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return {endpoint:`http://127.0.0.1:${server.address().port}${route}`,receipt:()=>receipt,waitForReceipt,close};
 }catch(e){await close();throw e;}
}
