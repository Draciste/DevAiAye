#!/usr/bin/env node
import {readFile} from 'node:fs/promises';

if(process.argv.length===3&&process.argv[2]==='help')process.argv[2]='--help';
if(process.argv[2]==='update'){
 await (await import('../tools/update/cli.mjs')).cli(process.argv.slice(3));
}else if(process.argv.length===3&&['version','--version'].includes(process.argv[2])){
 try{process.stdout.write(await readFile(new URL('../RELEASE.json',import.meta.url),'utf8')+'\n');}
 catch{
  console.error(JSON.stringify({ok:false,code:'RELEASE_METADATA_UNREADABLE',error:'Cannot read RELEASE.json next to this installation.'}));
  process.exitCode=1;
 }
}else await import('../tools/devaiaye.mjs');
