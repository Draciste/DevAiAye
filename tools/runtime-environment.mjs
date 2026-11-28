import os from 'node:os';
import {open} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const exec = promisify(execFile);
async function readSmall(file) {
 let h;
 try { h=await open(file,'r'); const b=Buffer.alloc(4097); const {bytesRead}=await h.read(b,0,b.length,0); return bytesRead<=4096?b.subarray(0,bytesRead).toString('utf8'):null; }
 catch { return null; } finally { await h?.close().catch(()=>{}); }
}
async function runSmall(file,args) {
 try { return (await exec(file,args,{timeout:3000,maxBuffer:16384,windowsHide:true})).stdout.trim(); }
 catch { return null; }
}
function vendorHint(text) {
 if(typeof text!=='string')return null;
 for(const [pattern,label] of [[/qemu/i,'QEMU'],[/\bkvm\b/i,'KVM'],[/vmware/i,'VMware'],[/virtualbox|innotek/i,'VirtualBox'],[/parallels/i,'Parallels'],[/microsoft.*virtual machine|virtual machine.*microsoft/is,'Hyper-V']])if(pattern.test(text))return label;
 return null;
}
// Optional observations of this Node runtime, never a claim about a remote
// browser, the physical host, working graphics, or successful guest integration.
export async function inspectRuntimeEnvironment(deps={}) {
 const platform=deps.platform??process.platform, arch=deps.arch??process.arch;
 const release=deps.release??os.release(), env=deps.env??process.env;
 const read=deps.read??readSmall, run=deps.run??runSmall;
 const out={scope:'local Node runtime; browser location may differ',platform,architecture:arch,
  display:{sessionType:['x11','wayland','tty'].includes(env.XDG_SESSION_TYPE)?env.XDG_SESSION_TYPE:null,x11Configured:!!env.DISPLAY,waylandConfigured:!!env.WAYLAND_DISPLAY,sessionBusConfigured:!!env.DBUS_SESSION_BUS_ADDRESS},
  virtualization:{state:'unknown',hints:[]},translation:{state:'unknown'},
  limits:['Environment flags and vendor strings are hints, not proof of a working display or VM.',
   'No hint does not prove bare metal. These observations do not measure the remote browser.',
   'Verify actual graphics render/compute output separately; do not infer GPU support from installed libraries.']};
 if(platform==='linux'){
  if(/microsoft|wsl/i.test(release))out.virtualization.hints.push({kind:'WSL',basis:'kernel release'});
  const [product,vendor,docker]=await Promise.all([read('/sys/class/dmi/id/product_name'),read('/sys/class/dmi/id/sys_vendor'),read('/.dockerenv')]);
  const hint=vendorHint([vendor,product].filter(x=>typeof x==='string').join(' '));
  if(hint)out.virtualization.hints.push({kind:hint,basis:'DMI vendor/product; no identifiers returned'});
  if(docker!==null||env.container)out.virtualization.hints.push({kind:'container-indicator',basis:docker!==null?'dockerenv marker':'container environment indicator'});
 }else if(platform==='darwin'){
  const translated=await run('/usr/sbin/sysctl',['-in','sysctl.proc_translated']);
  if(translated==='0'||translated==='1')out.translation={state:'observed',probeProcessTranslated:translated==='1',nodeProcessTranslation:'unknown-not-probed-in-process',basis:'sysctl.proc_translated of the spawned sysctl helper, not Node or browser'};
 }else if(platform==='win32'){
  const raw=await run('powershell.exe',['-NoProfile','-NonInteractive','-Command','$x=Get-CimInstance Win32_ComputerSystem -ErrorAction Stop; [pscustomobject]@{manufacturer=$x.Manufacturer;model=$x.Model;hypervisorPresent=$x.HypervisorPresent}|ConvertTo-Json -Compress']);
  try{const x=JSON.parse(raw);if(x&&typeof x==='object'){
   const hint=vendorHint([x.manufacturer,x.model].filter(v=>typeof v==='string').join(' '));
   if(hint)out.virtualization.hints.push({kind:hint,basis:'CIM manufacturer/model; no identifiers returned'});
   if(typeof x.hypervisorPresent==='boolean')out.virtualization.hypervisorPresent=x.hypervisorPresent;
   out.virtualization.hypervisorMeaning='Windows may itself be the Hyper-V host; this field alone does not establish a guest.';
  }}catch{}
 }
 if(out.virtualization.hints.length)out.virtualization.state='hints-observed';
 return out;
}
