import { rename } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

// Only for callers that already own the completed temporary file and any
// necessary transaction lock. Never remove the destination or repeat an effect.
const windowsDelays = [10, 25, 50, 100, 200, 400];
const transientWindowsCodes = new Set(['EPERM', 'EACCES', 'EBUSY']);

export function createAtomicReplacer({ platform = process.platform, renameFile = rename, wait = delay, retryDelays = windowsDelays } = {}) {
  return async function atomicReplace(source, destination) {
    for (let attempt = 0; ; attempt++) {
      try {
        await renameFile(source, destination);
        return;
      } catch (error) {
        if (platform !== 'win32' || !transientWindowsCodes.has(error?.code) || attempt >= retryDelays.length) throw error;
        await wait(retryDelays[attempt]);
      }
    }
  };
}

export const atomicReplace = createAtomicReplacer();
