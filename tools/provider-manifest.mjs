import path from 'node:path';
import {readBoundedJSON} from './bounded-json.mjs';
import {developerRegistry} from './developer-features.mjs';
// Declared ports describe the existing provider boundary; they do not invent a
// Firefox/Safari implementation or promote registration to runtime availability.
export const providerPorts=Object.freeze({identity:'identity/claims/session',evaluate:'run/targetCode',events:'watch/readWatch/closeWatch',streams:'streamResponse/downloadMediaAsset',artifacts:'withArtifact/local outputs',diagnostics:'doctor/layeredDiagnostics/native and explicit target CDP'});
export async function describeProvider({root,method,platform=process.platform,arch=process.arch}={}){
 const release=await readBoundedJSON(path.join(root,'RELEASE.json'),{maxBytes:16384});if(method!==undefined&&!Object.hasOwn(developerRegistry,method))throw Error('Unknown developer method');
 const out={kind:'provider-manifest',id:'playwright-chrome-extension',release:release.version,host:{platform,arch},ports:providerPorts,implemented:true,availability:'unknown-not-probed',rights:'not-checked; caller grants do not establish provider or target capability',platformQualification:{windows:'see version-specific verification',linux:'scoped WSL2/Wayland/ARM receipts; version-specific verification, not every method',macos:'See the published platform scope and verification. New methods require their own evidence.'},platformGuide:'docs/PORTABILITY.md',verification:release.verification,dispatch:false};
 if(method)out.method={...developerRegistry[method],observed:'not-observed-by-description'};
 else out.registry={count:Object.keys(developerRegistry).length,detail:'provider describe --method NAME; dev --help --method NAME'};
 return out;
}
