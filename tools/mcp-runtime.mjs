// Separate the optional v2 tree from the production server and all test
// clients. A missing direct installation must not resolve via a parent.
import {createRequire} from 'node:module';
import {readFileSync,realpathSync} from 'node:fs';
import {join,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
export function selectedGeneration(value=process.env.DEVAIAYE_MCP_SDK){
 if(value!==undefined&&!['1','2'].includes(value))throw Error('DEVAIAYE_MCP_SDK must be 1 (default) or 2 (separate preview).');
 return value==='2'?2:1;
}
export function identifySdk(generation){
 const file=realpathSync(fileURLToPath(new URL('../runtime/'+(generation===2?'mcp-v2/':'')+'package.json',import.meta.url)));
 const root=dirname(file);
 const pkg=read(file),lock=read(join(root,'package-lock.json'));
 const from=createRequire(file);
 const loaded={};
 for(const m of generation===2?['server','core']:['sdk']){
  const name='@modelcontextprotocol/'+m;
  const dir=join(root,'node_modules',name);
  if(realpathSync(dir)!==dir)throw Error('Displaced SDK directory');
  const actual=read(join(dir,'package.json'));
  if(actual.name!==name||actual.version!==pkg.dependencies[name]||
     lock.packages['node_modules/'+name]?.version!==actual.version||
     lock.packages['']?.dependencies?.[name]!==actual.version||!actual.version.startsWith(generation+'.'))
   throw Error('SDK package does not match the selected manifest and lock.');
  loaded[name]=actual.version;
 }
 const entry=part=>{
  const name='@modelcontextprotocol/'+part.split('/')[0];
  const resolved=realpathSync(from.resolve('@modelcontextprotocol/'+part));
  const rel=relative(join(root,'node_modules',name),resolved);
  if(!loaded[name]||isAbsolute(rel)||rel.startsWith('..'))throw Error('SDK entry resolved outside the selected installation.');
  return pathToFileURL(resolved).href;
 };
 return {entry,loaded};
}
export async function serverSdk(){
 const generation=selectedGeneration();
 try{
  const {entry,loaded}=identifySdk(generation);
  const two=generation===2;
  const {Server}=await import(entry(two?'server':'sdk/server/index.js'));
  const {StdioServerTransport,serveStdio}=await import(entry(two?'server/stdio':'sdk/server/stdio.js'));
  const types=await import(entry(two?'core':'sdk/types.js'));
  return {generation,loaded,Server,StdioServerTransport,serveStdio,JSONRPCMessageSchema:types.JSONRPCMessageSchema,
   level:two?'logging/setLevel':types.SetLevelRequestSchema,
   list:two?'tools/list':types.ListToolsRequestSchema,call:two?'tools/call':types.CallToolRequestSchema};
 }catch{
  throw Error(generation===2?
   'MCP SDK 2 was selected but its direct packages are missing, displaced or incompatible. Run npm ci --prefix runtime/mcp-v2 --ignore-scripts or explicitly select SDK 1.':
   'DevAiAye MCP SDK 1 is missing, displaced or incompatible. Check npm ci --prefix runtime.');
 }
}
