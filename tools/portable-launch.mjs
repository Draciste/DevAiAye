#!/usr/bin/env node
import {inspectPortableProvider,startDisposableScenario084} from './portable-provider.mjs';

const help={
 usage:'node tools/portable-launch.mjs help|status|scenario FIXTURE [ENGINE] [MODE]',
 description:'Portable launcher discovery and fixed disposable scenarios. For an ordinary Chrome session use node tools/devaiaye.mjs --help.',
 requirements:'Node.js and this package runtime. Portable test engines must be installed separately.',
 warning:'Status checks executable presence. The scenario command launches its own local browser and worker.'
};
const [command='help',...args]=process.argv.slice(2);

if(['help','--help','-h'].includes(command)){
 console.log(JSON.stringify(help,null,2));
}else if(command==='status'){
 console.log(JSON.stringify(await inspectPortableProvider(),null,2));
}else if(command==='scenario'&&args.length>=1&&args.length<=3){
 let job, interrupted=false;
 const interrupt=()=>{interrupted=true;void job?.stop();};
 process.on('SIGINT',interrupt);
 try {
  const [scenario,engine,mode]=args;
  job=await startDisposableScenario084({scenario,engine,mode,disposable:true});
  if(interrupted)await job.stop();
  const receipt=await job.wait();
  console.log(JSON.stringify(receipt,null,2));
  process.exitCode=interrupted?130:receipt.state==='finished'?0:1;
 } catch(error) {
  console.error(error.message);
  process.exitCode=interrupted?130:1;
 } finally {
  process.removeListener('SIGINT',interrupt);
 }
}else{
 console.error('Unknown command or arguments. Use help.');
 process.exitCode=2;
}
