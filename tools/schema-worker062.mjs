import {parentPort,workerData} from 'node:worker_threads';
import {createRequire} from 'node:module';
try{const req=createRequire(new URL('../runtime/package.json',import.meta.url)),Ajv=req('ajv');const ajv=new Ajv({strict:false,allErrors:false});const validate=ajv.compile(workerData.schema);parentPort.postMessage({valid:validate(workerData.args)===true});}catch{parentPort.postMessage({invalidSchema:true});}
