import os from 'node:os';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
const runFile=promisify(execFile);

export function cpuDelta(a,b) {
 if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length||!a.length)return {state:'unavailable',reason:'cpu topology changed'};
 let total=0,idle=0;for(let i=0;i<a.length;i++){for(const k of ['user','nice','sys','idle','irq']){const d=b[i].times[k]-a[i].times[k];if(!Number.isFinite(d)||d<0)return {state:'unavailable',reason:'counter reset'};total+=d;if(k==='idle')idle+=d;}}
 return total>0?{state:'observed',busyPercent:100*(total-idle)/total,denominator:'aggregate logical CPU time',unit:'percent',intervalCpuMs:total}:{state:'unavailable',reason:'zero interval'};
}
const safeUnsigned=s=>{if(typeof s!=='string'||!/^\d+$/.test(s))return null;const n=Number(s);return Number.isSafeInteger(n)?n:null;};
function kbField(s,k){const m=s.match(new RegExp('^'+k+':\\s+(\\d+)\\s+kB(?:\\s|$)','m'));if(!m)return null;const n=safeUnsigned(m[1]);return n!==null&&n<=Math.floor(Number.MAX_SAFE_INTEGER/1024)?n*1024:null;}
export function parseMemoryInfo(s){return {committedBytes:kbField(s,'Committed_AS'),limitBytes:kbField(s,'CommitLimit')};}
export function parseProcStatus(s){return {rssBytes:kbField(s,'VmRSS'),virtualBytes:kbField(s,'VmSize'),swapBytes:kbField(s,'VmSwap')};}
export function parseCgroupV2(s){const m=s.match(/^0::(\/[^\r\n]*)$/m);if(!m)return null;const parts=m[1].split('/').filter(Boolean);return parts.some(x=>x==='.'||x==='..'||x.includes('\\')||x.includes('\0'))?null:parts;}
function cgroupMount(info,parts){
 const group='/'+parts.join('/'), mounts=[];
 for(const line of info.split('\n')){const fields=line.split(' '),sep=fields.indexOf('-');if(sep<6||fields[sep+1]!=='cgroup2')continue;
  const decode=x=>x.replace(/\\(040|011|012|134)/g,(_,n)=>String.fromCharCode(parseInt(n,8)));
  const root=decode(fields[3]),mount=decode(fields[4]);
  const valid=x=>x.startsWith('/')&&!x.includes('\0')&&!x.split('/').some(y=>y==='.'||y==='..');
  if(!valid(root)||!valid(mount))continue;
  if(root==='/'||group===root||group.startsWith(root+'/'))mounts.push({root,mount,relative:root==='/'?group.slice(1):group.slice(root.length).replace(/^\//,'')});
 }
 mounts.sort((a,b)=>b.root.length-a.root.length);return mounts[0]??null;
}
export async function linuxSnapshot(pid,{read=readFile}={}){
 if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid PID');
 const result={commit:{state:'unavailable'},cgroup:{state:'unavailable',scope:'Node process cgroup',reason:'cgroup v2 mapping unavailable'},process:{state:'unavailable',pid}};
 try{const s=await read('/proc/meminfo','utf8'),v=parseMemoryInfo(s);if(v.committedBytes!==null&&v.limitBytes!==null)result.commit={state:'observed',...v,source:'/proc/meminfo'};}catch{}
 try{
  const parts=parseCgroupV2(await read('/proc/self/cgroup','utf8'));
  const info=await read('/proc/self/mountinfo','utf8');
  const mount=parts&&cgroupMount(info,parts);
  if(mount){
   const relative=mount.relative?mount.relative.split('/'):[];
   if(relative.length>64)throw Error('cgroup depth limit');
   const levels=[];let incomplete=false;
   for(let depth=relative.length;depth>=0;depth--){
    const base=path.posix.join(mount.mount,...relative.slice(0,depth));
    try{const [rawCurrent,rawMax]=await Promise.all([read(base+'/memory.current','utf8'),read(base+'/memory.max','utf8')]);
     const current=safeUnsigned(rawCurrent.trim()),limit=rawMax.trim()==='max'?null:safeUnsigned(rawMax.trim());
     if(current===null||(limit===null&&rawMax.trim()!=='max'))throw Error('invalid or imprecise value');
     levels.push({path:base,currentBytes:current,limitBytes:limit,headroomBytes:limit===null?null:Math.max(0,limit-current)});
    }catch{incomplete=true;break;}
   }
   const leaf=levels[0];
   if(leaf){const finite=levels.filter(x=>x.limitBytes!==null);
    result.cgroup={state:incomplete?'partial':'observed',scope:'Node process cgroup',currentBytes:leaf.currentBytes,limitBytes:leaf.limitBytes,unlimited:leaf.limitBytes===null?(finite.length?false:null):false,leafUnlimited:leaf.limitBytes===null,observedLimitBytes:finite.length?Math.min(...finite.map(x=>x.limitBytes)):null,observedHeadroomBytes:finite.length?Math.min(...finite.map(x=>x.headroomBytes)):null,levels,visibleHierarchyComplete:!incomplete,source:'cgroup v2 memory.current and memory.max via /proc/self/mountinfo',meaning:'Visible Node cgroup hierarchy only; ancestors outside the mount or cgroup namespace may impose additional limits. Headroom is a snapshot and includes sibling usage at each ancestor.',...(incomplete?{reason:'an ancestor was inaccessible or had invalid values'}:{})};
   }else result.cgroup={state:'unavailable',scope:'Node process cgroup',reason:'leaf cgroup inaccessible or values invalid'};
  }
 }catch{}
 try{const v=parseProcStatus(await read(`/proc/${pid}/status`,'utf8'));if(v.rssBytes!==null)result.process={state:'observed',pid,...v,source:`/proc/${pid}/status`,meaning:'RSS and virtual bytes; neither is private nor GPU memory'};}catch{}
 return result;
}
export async function windowsSnapshot(pid,{run=runFile}={}){
 if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid PID');
 const script=`$ErrorActionPreference='Stop'; $m=Get-CimInstance -ClassName Win32_PerfFormattedData_PerfOS_Memory; $p=Get-Process -Id ${pid} -ErrorAction SilentlyContinue; [pscustomobject]@{committedBytes=if($null -ne $m.CommittedBytes){[double]$m.CommittedBytes}else{$null};limitBytes=if($null -ne $m.CommitLimit){[double]$m.CommitLimit}else{$null};pid=${pid};rssBytes=if($p -and $null -ne $p.WorkingSet64){[double]$p.WorkingSet64}else{$null};privateBytes=if($p -and $null -ne $p.PrivateMemorySize64){[double]$p.PrivateMemorySize64}else{$null}} | ConvertTo-Json -Compress`;
 try{const {stdout}=await run('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{timeout:5000,maxBuffer:16384,windowsHide:true,encoding:'utf8'});const x=JSON.parse(stdout);const valid=n=>Number.isSafeInteger(n)&&n>=0;return {commit:valid(x.committedBytes)&&valid(x.limitBytes)?{state:'observed',committedBytes:x.committedBytes,limitBytes:x.limitBytes,source:'Win32_PerfFormattedData_PerfOS_Memory'}:{state:'unavailable'},process:valid(x.rssBytes)&&valid(x.privateBytes)?{state:'observed',pid,rssBytes:x.rssBytes,privateBytes:x.privateBytes,source:'Get-Process WorkingSet64 and PrivateMemorySize64'}:{state:'unavailable',pid},cgroup:{state:'not_applicable'}};}catch{return {commit:{state:'unavailable',reason:'Windows provider failed or timed out'},process:{state:'unavailable',pid},cgroup:{state:'not_applicable'}};}
}
export function parseNvidiaSMI(text){
 if(typeof text!=='string'||Buffer.byteLength(text)>16384)throw Error('Invalid NVIDIA output');
 const nullable=s=>{const n=Number(s);return s&&Number.isFinite(n)&&n>=0?n:null;};
 const rows=text.trim()?text.trim().split(/\r?\n/):[];if(rows.length>128)throw Error('GPU count limit');
 return rows.map(line=>{const fields=[];let v='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){v+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){fields.push(v.trim());v='';}else v+=c;}if(quoted)throw Error('Malformed GPU CSV');fields.push(v.trim());if(fields.length!==6||!/^\d+$/.test(fields[0])||fields[1].length>256||fields[2].length>128)throw Error('Malformed GPU CSV');const index=Number(fields[0]),utilization=nullable(fields[3]),asBytes=x=>{const n=nullable(x);return n!==null&&Number.isSafeInteger(n*1048576)?n*1048576:null;};if(!Number.isSafeInteger(index))throw Error('GPU index exceeds safe range');return {index,name:fields[1]||null,driverVersion:fields[2]||null,utilizationPercent:utilization!==null&&utilization<=100?utilization:null,memoryUsedBytes:asBytes(fields[4]),memoryTotalBytes:asBytes(fields[5])};});
}
export async function sampleNvidiaGPU({nvidiaSMI,run=runFile,platform=process.platform}={}){
 if(nvidiaSMI!==undefined&&(typeof nvidiaSMI!=='string'||!path.isAbsolute(nvidiaSMI)||nvidiaSMI.length>1024||nvidiaSMI.includes('\0')))throw Error('nvidiaSMI must be an absolute executable path');
 const executables=nvidiaSMI?[nvidiaSMI]:platform==='win32'?['C:\\Windows\\System32\\nvidia-smi.exe','C:\\Program Files\\NVIDIA Corporation\\NVSMI\\nvidia-smi.exe','nvidia-smi.exe']:['nvidia-smi'];
 const args=['--query-gpu=index,name,driver_version,utilization.gpu,memory.used,memory.total','--format=csv,noheader,nounits'];
 for(const exe of executables)try{const {stdout}=await run(exe,args,{timeout:3000,maxBuffer:16384,windowsHide:true,encoding:'utf8'});const devices=parseNvidiaSMI(stdout);if(!devices.length)return {state:'unavailable',reason:'provider reported no devices'};return {state:'observed',provider:'nvidia-smi',devices,scope:'whole NVIDIA device; not per browser, tab, application or GPU process',memoryUnit:'bytes (provider reports MiB)',utilizationUnit:'percent',limitations:['Snapshot only; shared allocations and other GPU vendors are not attributed.']};}catch{}
 return {state:'unavailable',reason:'NVIDIA provider unavailable, timed out, or returned invalid output'};
}
export async function sampleHostDiagnostics(options={}){
 if(options===null||typeof options!=='object'||Array.isArray(options))throw Error('Invalid host diagnostics options');
 for(const key of Object.keys(options))if(!['sampleMs','pid','gpu','nvidiaSMI'].includes(key))throw Error(`Unknown host diagnostics option: ${key}`);
 const {sampleMs=250,pid,gpu=false,nvidiaSMI}=options;
 if(!Number.isSafeInteger(sampleMs)||sampleMs<100||sampleMs>10000)throw Error('sampleMs must be 100..10000');
 if(pid!==undefined&&(!Number.isSafeInteger(pid)||pid<1))throw Error('Invalid PID');
 if(typeof gpu!=='boolean')throw Error('Invalid gpu option');if(nvidiaSMI!==undefined&&(typeof nvidiaSMI!=='string'||!path.isAbsolute(nvidiaSMI)||nvidiaSMI.length>1024||nvidiaSMI.includes('\0')))throw Error('nvidiaSMI must be an absolute executable path');
 const a=os.cpus(),aTime=process.hrtime.bigint(),aCpu=process.cpuUsage();await delay(sampleMs);const b=os.cpus(),elapsedMs=Number(process.hrtime.bigint()-aTime)/1e6,pCpu=process.cpuUsage(aCpu);
 const own={state:'observed',pid:process.pid,memoryBytes:process.memoryUsage(),cpuPercentOneCore:100*(pCpu.user+pCpu.system)/(elapsedMs*1000),denominator:'one logical CPU',source:'Node process.cpuUsage and process.memoryUsage'};
 const extras=process.platform==='linux'?await linuxSnapshot(pid??process.pid):process.platform==='win32'?await windowsSnapshot(pid??process.pid):{commit:{state:'unavailable',reason:'no native provider configured'},cgroup:{state:'not_applicable'},process:{state:'unavailable'}};
 const metric=(owner,name,{zeroUnknown=false}={})=>{try{if(typeof owner[name]!=='function')return {state:'unavailable',reason:'API not supported'};const value=owner[name]();if(!Number.isSafeInteger(value)||value<0||(zeroUnknown&&value===0))return {state:'unavailable',reason:zeroUnknown&&value===0?'unknown or no constraint reported':'invalid value'};return {state:'observed',value};}catch{return {state:'unavailable',reason:'API failed'};}};
 const nodeResources={scope:'Node process, not requested PID',availableMemoryBytes:metric(process,'availableMemory'),constrainedMemoryBytes:metric(process,'constrainedMemory',{zeroUnknown:true}),availableParallelism:metric(os,'availableParallelism'),meaning:'Point-in-time Node runtime estimates; available parallelism is not CPU quota usage or browser capacity.'};
 const other=pid===undefined?{state:'not_requested'}:extras.process;
 const graphics=gpu?await sampleNvidiaGPU({nvidiaSMI}):{state:'not_requested'};
 return {kind:'host-diagnostics',scope:'local host of Node process',platform:process.platform,elapsedMs,cpu:cpuDelta(a,b),memory:{totalBytes:os.totalmem(),freeBytes:os.freemem(),source:'node:os',meaning:'OS-reported physical memory; may not reflect container limits and is not browser or GPU allocation'},ownProcess:own,requestedProcess:other,nodeResources,commit:extras.commit,cgroup:extras.cgroup,gpu:graphics,limitations:['No browser-wide process mapping or application-worker attribution.','CPU sample is aggregate OS logical CPU time and may not represent container CPU quota; memory and GPU are later snapshots.']};
}
