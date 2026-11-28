import os from 'node:os';
import path from 'node:path';

// Must match the disposable Chrome profile's configured download directory.
export function downloadDirectory(env=process.env,home=os.homedir()) {
 const configured=env.DEVAIAYE_LAB_DOWNLOAD_DIR;
 if(configured!==undefined) {
  if(!configured.trim()||!path.isAbsolute(configured)) throw new Error('DEVAIAYE_LAB_DOWNLOAD_DIR must be an absolute path');
  return path.normalize(configured);
 }
 return path.join(home,'Downloads');
}
