#!/usr/bin/env node
import {readFile} from 'node:fs/promises';

if(process.argv.length===3&&['help','-h'].includes(process.argv[2]))process.argv[2]='--help';
if(process.argv[2]==='update'){
 await (await import('../tools/update/cli.mjs')).cli(process.argv.slice(3));
}else if(process.argv.length===3&&['version','--version'].includes(process.argv[2])){
 try{process.stdout.write(await readFile(new URL('../RELEASE.json',import.meta.url),'utf8')+'\n');}
 catch{
  console.error(JSON.stringify({ok:false,code:'RELEASE_METADATA_UNREADABLE',error:'Cannot read RELEASE.json next to this installation.'}));
  process.exitCode=1;
 }
}else {
 try{await import('../tools/devaiaye.mjs');}
 catch(error){
  if(error?.code!=='ERR_MODULE_NOT_FOUND'&&error?.code!=='MODULE_NOT_FOUND')throw error;
  console.error(JSON.stringify({ok:false,code:'RUNTIME_MODULE_UNAVAILABLE',error:'Check extraction and dependencies. At the installation root run npm run setup and retry doctor. Use --version to inspect release metadata.',cause:error.message}));
  process.exitCode=1;
 }
}
