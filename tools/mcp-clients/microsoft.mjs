// Separate fallback smoke. No connection to the user's browser, tokens,
// saved profile, or DevAiAye's own server. Test a new loopback document.
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {inspectDirectPlaywright,loadDirectPlaywright} from '../direct-playwright.mjs';

const root=await realpath(fileURLToPath(new URL('../../runtime/',import.meta.url)));
const load=async file=>JSON.parse(await readFile(file,'utf8'));
const pkg=await load(join(root,'package.json'));
const dir=join(root,'node_modules','@playwright','mcp');
const installed=await load(join(dir,'package.json'));
assert.equal(installed.name,'@playwright/mcp');
assert.equal(installed.version,pkg.dependencies[installed.name]);
const entry=join(dir,installed.bin['playwright-mcp']);
assert.equal(await realpath(entry),join(dir,'cli.js'));
const pw=await inspectDirectPlaywright(root);
assert.equal(pw.matchesPin,true);
const chromium=(await loadDirectPlaywright()).chromium;
const exe=resolve(chromium.executablePath());
const channel=process.argv.includes('--chrome');
const launch=channel?['--browser','chrome']:['--executable-path',exe];
const id='bridge-'+randomUUID();
const fixture=createServer((req,res)=>{
 if(req.url!=='/home'){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':'text/html;charset=UTF-8','cache-control':'no-store'});
 res.end('<title>Independent reader</title><h1>'+id+'</h1><p>Čtení 図形</p>');
});
const cwd=await mkdtemp(join(tmpdir(),'devaiaye-backup-'));
const client=new Client({name:'devaiaye-isolated-backup-check',version:pkg.version});
try{
 fixture.listen(0,'127.0.0.1');await once(fixture,'listening');
 const url='http://127.0.0.1:'+fixture.address().port+'/home';
 const transport=new StdioClientTransport({command:process.execPath,args:[entry,'--isolated','--headless',
   ...launch,'--output-dir',cwd],cwd,stderr:'pipe'});
 transport.stderr.resume();
 await client.connect(transport);
 const names=(await client.listTools()).tools.map(t=>t.name);
 const call=async(name,args={})=>{
  assert.ok(names.includes(name),name);
  const reply=await client.callTool({name,arguments:args});
  assert.ok(!reply.isError,JSON.stringify(reply.content).slice(0,390));
  return reply.content.map(x=>x.text).join('\n');
 };
 const server=client.getServerVersion();
 const cliVersion=execFileSync(process.execPath,[entry,'--version'],{cwd,encoding:'utf8',windowsHide:true}).trim();
 assert.equal(cliVersion,'Version '+installed.version);
 const core=await load(createRequire(entry).resolve('playwright-core/package.json'));
 assert.equal(core.name,'playwright-core');
 assert.equal(core.version,installed.dependencies['playwright-core']);
 // This wrapper advertises the core version over MCP and its own version via CLI.
 assert.equal(server.version,core.version);
 await call('browser_navigate',{url});
 const text=await call('browser_snapshot');
 assert.ok(text.includes(id)&&text.includes('Čtení 図形'),text.slice(0,300));
 await call('browser_close');
 console.log(JSON.stringify({server,cliVersion,browser:channel?'chrome':'playwright chromium',wrapper:installed.version,core:core.version,version:pkg.version,tools:names.length,rendered:true,context:'isolated',closed:true}));
}finally{
 await client.close();
 fixture.closeAllConnections();fixture.close();
 await rm(cwd,{recursive:true,force:true,maxRetries:5,retryDelay:120});
}
