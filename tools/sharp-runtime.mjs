import {createRequire} from 'node:module';

const requireRuntime = createRequire(new URL('../runtime/package.json',import.meta.url));

export function loadSharp(){
 try {
  return requireRuntime('sharp');
 } catch {
  throw Object.assign(Error('Sharp image codec unavailable. Run npm run setup with optional dependencies enabled for this platform, or choose a tool that does not require Sharp.'),{
   code:'IMAGE_CODEC_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false
  });
 }
}
