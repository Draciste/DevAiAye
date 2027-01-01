// Release inputs outside the npm inventory. Run from a trusted source tree.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mediaBuilds} from './media-toolchain.mjs';
import {mediaDigests} from './media-digests.mjs';
import {modelSources} from './ocr-models.mjs';

const read = file => readFile(new URL('../'+file,import.meta.url));
const json = async file => JSON.parse(await read(file));
const digest = data => createHash('sha256').update(data).digest('hex');
export async function componentSources(){
 const current=await json('assets/public-suffix-generation.json');
 const previous=await json('assets/public-suffix-source.json');
 if(current.source.sha256!==digest(Buffer.from(current.dataBase64,'base64'))||
    previous.sha256!==digest(await read('assets/public-suffix-list.dat')))throw Error('PSL input differs from its manifest');
 const media=Object.entries(mediaBuilds).map(([platform,build])=>({
  platform,archives:build.archives,executables:mediaDigests[platform],
  licenseEvidence:'GPL-3.0-or-later indicated by --enable-gpl, --enable-version3 and embedded license text in these pinned binaries. Recheck both -L banners on the target.',
  licenseSource:'https://ffmpeg.org/legal.html'
 }));
 const witness=await json('tools/tab-witness/manifest.json');
 return {
  schema:1,
  shipped:{
   publicSuffixList:{active:current.source,retained:previous},
   witness:{name:witness.name,version:witness.version,license:'MIT',sha256:digest(await read('tools/tab-witness/witness.js'))},
   verifierTrust:{source:'https://tuf-repo.github.com/3.root.json',sha256:digest(await read('tools/update/github-root.json'))}
  },
  installedSeparately:{
   media,
   portableMedia:{required:true,source:'release-pinned client installation',...await json('tools/portable-media-lock.json')},
   ocr:{optional:true,files:modelSources(),license:'Apache-2.0',source:'https://github.com/tesseract-ocr/tessdata_fast'},
   hostProvided:[
    ['Node.js','https://nodejs.org/'],['npm','https://www.npmjs.com/package/npm'],
    ['Google Chrome','https://www.google.com/chrome/'],['Microsoft Playwright extension','https://chromewebstore.google.com/detail/playwright-extension/mmlmfjhmonkocbjadbfplnigmagldckm'],
    ['Google Chrome DevTools MCP','https://github.com/ChromeDevTools/chrome-devtools-mcp'],
    ['uBlock Origin (optional)','https://github.com/gorhill/uBlock'],
    ['Playwright browser binaries (test profiles)','https://playwright.dev/docs/browsers']
   ].map(([name,source])=>({name,source,version:'inspect the selected installation'}))
  }
 };
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(await componentSources(),null,2));
