// An independent disposable browser must use the library under this installation.
// Package resolution for the bridge CLI or the backup MCP may select a different core.
import {createRequire} from 'node:module';
import {readFile,realpath,lstat} from 'node:fs/promises';
import {join,dirname,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const runtime=fileURLToPath(new URL('../runtime',import.meta.url));
const json=async file=>JSON.parse(await readFile(file,'utf8'));
export async function inspectDirectPlaywright(dir=runtime){
 const root=await realpath(dir);
 const modules=join(root,'node_modules');
 const base=join(modules,'playwright');
 async function local(p){
  if(relative(p,await realpath(p))!==''||!(await lstat(p)).isFile())
   throw Error('Redirected Playwright installation');
  return p;
 }
 const manifest=await json(await local(join(base,'package.json')));
 const pin=(await json(await local(join(root,'package.json')))).dependencies?.playwright;
 const lock=(await json(await local(join(root,'package-lock.json')))).packages;
 if(manifest.name!=='playwright'||!/^1\.\d{1,8}\.\d{1,8}(?:-[a-zA-Z0-9.-]{1,80})?$/.test(manifest.version)||
    !pin||lock?.['']?.dependencies?.playwright!==pin||lock?.['node_modules/playwright']?.version!==pin)
  throw Error('Missing or inconsistent Playwright dependency');
 const entry=await local(join(base,'index.mjs'));
 const from=createRequire(entry);
 if(relative(base,dirname(await local(from.resolve('playwright/package.json'))))!=='')
  throw Error('Playwright resolved outside the direct installation');
 const corePath=await local(from.resolve('playwright-core/package.json'));
 if(![join(modules,'playwright-core'),join(base,'node_modules','playwright-core')].includes(dirname(corePath)))
  throw Error('Playwright core resolved outside the installation');
 const core=await json(corePath);
 if(core.name!=='playwright-core'||manifest.dependencies?.['playwright-core']!==core.version||core.version!==manifest.version)
  throw Error('Playwright and its core disagree');
 return {entry,installed:manifest.version,core:core.version,coreDir:dirname(corePath),pin,matchesPin:pin===manifest.version};
}
export async function loadDirectPlaywright(){
 const {entry}=await inspectDirectPlaywright();
 return import(pathToFileURL(entry).href);
}
