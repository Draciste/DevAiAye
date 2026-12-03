import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {access,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assembleAsset,expansionMedia062Methods,exportEvidenceBundle,planAssetAcquisition,verifyEvidenceBundle} from '../tools/media-expansion062.mjs';
import {loadSharp} from '../tools/sharp-runtime.mjs';

test('tile evidence distinguishes nothing, partial coverage and a verified continuation',async t=>{
 const root=await mkdtemp(join(tmpdir(),'devaiaye-tile-coverage-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const plan=planAssetAcquisition({
  format:'dzi',manifestURL:'https://fixture.invalid/sample.dzi',
  manifestText:'<Image xmlns="http://schemas.microsoft.com/deepzoom/2008" TileSize="2" Overlap="0" Format="png"><Size Width="6" Height="2"/></Image>'
 });
 assert.equal(plan.tiles.length,3);
 const picture=await loadSharp()({create:{width:2,height:2,channels:4,background:{r:1,g:2,b:3,alpha:0}}}).png().toBuffer();
 const sha256=createHash('sha256').update(picture).digest('hex');
 const urls=[];
 let missing=new Set([0]);
 const browser={async downloadMediaAsset(_tab,{url,output}){
  const index=plan.tiles.findIndex(tile=>tile.url===url);
  urls.push(index);
  if(missing.has(index))throw Object.assign(Error('Missing tile'),{code:'HTTP_STATUS_404'});
  await writeFile(output,picture,{flag:'wx'});
  return {bytes:picture.length,sha256};
 }};
 const acquire=(name,options={})=>expansionMedia062Methods.acquirePlannedAsset.call(browser,1,
  {plan,directory:join(root,name),acknowledgeRequest:true,...options});
 const assemble=(name)=>assembleAsset({plan,directory:join(root,name),output:join(root,name+'.png'),acknowledgeCost:true});
 await acquire('none');
 assert.deepEqual(urls.splice(0),[0]);
 const noImage=await assemble('none');
 assert.equal(noImage.state,'no-tiles-assembled');
 assert.deepEqual(noImage.coverage.missingTiles,[0,1,2]);
 assert.equal(noImage.coverage.coveredPixels,0);
 await assert.rejects(access(join(root,'none.png')),{code:'ENOENT'});
 missing=new Set([1]);
 await acquire('some',{continueOnMissing:true});
 assert.deepEqual(urls.splice(0),[0,1,2]);
 const partial=await assemble('some');
 assert.equal(partial.state,'partial');
 assert.equal(partial.coverage.coveredPixels,8);
 assert.deepEqual(partial.coverage.missingTiles,[1]);
 const bundle=join(root,'bundle');
 await exportEvidenceBundle({directory:bundle,artifacts:[{id:'map',path:partial.output,kind:'image',coverage:partial.coverage}]});
 assert.deepEqual((await verifyEvidenceBundle({directory:bundle})).items[0].declaredCoverage,partial.coverage);
 missing.clear();
 const resumed=await acquire('resumed',{reuseDirectory:join(root,'some')});
 assert.equal(resumed.complete,true);
 assert.equal(resumed.reusedTiles,2);
 assert.deepEqual(urls,[1]);
 assert.equal((await assemble('resumed')).coverage.coveredPixels,12);
});
