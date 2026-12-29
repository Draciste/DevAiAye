import { verifiedStage } from './verify.mjs';
import { validVersion } from './core.mjs';
const [version, stage, libraries, trust] = process.argv.slice(2);
if (!validVersion(version) || !trust) throw Error('Missing internal verification inputs');
try {
  const {checkStagedLibraries} = await import('./verifier-cache.mjs');
  await checkStagedLibraries(libraries);
  console.log(JSON.stringify(await verifiedStage(version, stage, libraries, trust)));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
