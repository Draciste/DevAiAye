// Read only package metadata for the selected local entry. Never start, import
// or forward a configured command, its arguments, environment or credentials.
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {open,lstat,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {json} from './core.mjs';

const tool='chrome-devtools-mcp';
const remediation='Supply CHROME_DEVTOOLS_MCP_PACKAGE_DIR pointing to the active npm package, or an observed host inventory, then run update check --only dependencies --fresh.';
function local(absolute){
 return typeof absolute==='string'&&path.isAbsolute(absolute)&&!/^[/\\]{2}/.test(absolute)&&!absolute.includes('\0');
}
function unknown(basis){
 return {binding:basis,presence:'configured / unverified',installed:null,
   availability:remediation};
}

export async function inspectDevtoolsPackage(dir,entry,basis){
 if(!local(dir)||entry!=null&&!local(entry))return null;
 try{
  const source=await realpath(dir);
  const pkg=await json(path.join(source,'package.json'));
  if(pkg?.name!==tool||typeof pkg.version!=='string'||!/^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(pkg.version)||
    pkg.version.length>96)return null;
  const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin?.[tool];
  if(typeof bin!=='string'||!bin||path.isAbsolute(bin))return null;
  const candidate=await realpath(path.resolve(source,bin));
  const relative=path.relative(source,candidate);
  if(!relative||path.isAbsolute(relative)||relative.split(path.sep)[0]==='..'||
     !(await lstat(candidate)).isFile()||entry!=null&&path.relative(candidate,await realpath(entry))!=='')return null;
  return {source,installed:pkg.version,presence:'installed',owner:'selected npm installation',binding:basis};
 }catch{return null;}
}

const codeDir=fileURLToPath(new URL('.',import.meta.url));
const ownRoot=path.basename(codeDir)==='bootstrap'?null:path.resolve(codeDir,'../..');
async function configReader(selected){
 // In a managed fallback, ../../runtime would point outside the managed home.
 // A legacy copy without its own parser can still supply an explicit MCP path.
 const root=ownRoot??selected;
 if(!local(root))throw Error('Release runtime unavailable');
 const runtime=path.join(await realpath(root),'runtime');
 const spec=(await json(path.join(runtime,'package.json')))?.dependencies?.['smol-toml'];
 if(typeof spec!=='string'||!spec)throw Error('No release-local TOML reader declared');
 const pkg=path.join(runtime,'node_modules','smol-toml');
 const require=createRequire(import.meta.url);
 const main=require.resolve(pkg);
 if(!main.startsWith(pkg+path.sep)||await realpath(main)!==main)
  throw Error('TOML reader outside the selected package');
 return require(main).parse;
}

async function fromConfig(file,selected){
 if(!local(file))return null;
 const stat=await lstat(file);
 if(!stat.isFile()||stat.size>2*1024*1024)throw Error('Unsupported settings');
 const fd=await open(file,'r');
 try{
  const bytes=Buffer.alloc(stat.size+1);
  let length=0;
  while(length<bytes.length){
   const {bytesRead}=await fd.read(bytes,length,bytes.length-length,null);
   if(!bytesRead)break;
   length+=bytesRead;
  }
  if(length!==stat.size)throw Error('Settings changed');
  const parse=await configReader(selected);
  const data=parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
  const servers=data.mcp_servers;
  if(!servers)return null;
  const keys=['chrome-devtools','chrome-devtools-mcp','chrome_devtools','chrome_devtools_mcp'];
  const candidates=Object.entries(servers).filter(([name,s])=>s?.enabled!==false&&
    (keys.includes(name)||Array.isArray(s?.args)&&s.args.some(a=>local(a)&&path.basename(a)==='chrome-devtools-mcp.js')));
  if(!candidates.length)return null;
  if(candidates.length!==1)throw Error('Ambiguous configuration');
  const {command,args}=candidates[0][1];
  if(typeof command!=='string'||!/^node(?:\.exe)?$/i.test(path.basename(command))||
     !Array.isArray(args)||!local(args[0]))throw Error('Expected direct node package entry');
  const flags=args.slice(1);
  // Only report the two explicit choices. Never infer the running policy,
  // explain an absent flag as opt-in, or expose any other argument.
  const setting=(key)=>{
   const matches=flags.filter(a=>typeof a==='string'&&
    new RegExp('^--(?:no-)?'+key+'(?:=|$)','i').test(a.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())));
   if(!matches.length)return 'unspecified';
   return !flags.includes('--')&&matches.length===1&&matches[0]==='--no-'+key?'disabled-by-flag':'unverified';
  };
  return {entry:args[0],privacyFlags:{
   usageStatistics:setting('usage-statistics'),performanceCrux:setting('performance-crux')
  }};
 }finally{await fd.close();}
}

export async function configuredDevtools(env=process.env,selected){
 const explicit=env.CHROME_DEVTOOLS_MCP_PACKAGE_DIR;
 if(explicit)return await inspectDevtoolsPackage(explicit,null,'package-directory')??unknown('package-directory');
 const home=env.CODEX_HOME||path.join(homedir(),'.codex');
 if(!local(home))return unknown('codex-config');
 let config;
 try{config=await fromConfig(path.join(home,'config.toml'),selected);}
 catch(e){return e.code==='ENOENT'&&e.path===path.join(home,'config.toml')?null:unknown('codex-config');}
 if(!config)return null;
 const {entry,privacyFlags}=config;
 // Walk within the selected package, never fall back to an unrelated PATH copy.
 try{
  let dir=path.dirname(await realpath(entry));
  for(let i=0;i<16;i++){
   const pkg=await inspectDevtoolsPackage(dir,entry,'codex-config');
   if(pkg)return {...pkg,privacyFlags};
   const parent=path.dirname(dir);
   if(path.basename(dir)==='node_modules'||parent===dir)break;
   dir=parent;
  }
 }catch{}
 return unknown('codex-config');
}
export const devtoolsHelp=remediation;
