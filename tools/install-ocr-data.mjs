import {ensureModel,languages} from './ocr-models.mjs';
const selected=[...new Set(process.argv.slice(2))];
if(!selected.length||selected.some(code=>!languages.includes(code)))
 throw Error('Usage: node tools/install-ocr-data.mjs ces eng (select one or both)');
for(const code of selected)console.log(JSON.stringify(await ensureModel(code)));
