// An emulation feature can be selected by its public alias or its CSS name.
// Export copies in schemas and keep the validation table private.
const mediaFeaturesTable=[
  ['colorScheme','prefers-color-scheme',['light','dark','no-preference']],
  ['reducedMotion','prefers-reduced-motion',['reduce','no-preference']],
  ['forcedColors','forced-colors',['active','none']],
  ['contrast','prefers-contrast',['more','less','no-preference','custom']]
];
export function emulationMediaSchema(){
  return {
    type:'object',additionalProperties:false,minProperties:1,
    properties:Object.fromEntries(mediaFeaturesTable.flatMap(([alias,css,values])=>
      [alias,css].map(key=>[key,{enum:[...values]}]))),
    allOf:mediaFeaturesTable.map(([alias,css])=>({not:{required:[alias,css]}}))
  };
}
export function mediaFeatures(media){
  if(!media||typeof media!=='object'||Array.isArray(media)||!Object.keys(media).length)
    throw Error('Nonempty media feature map required');
  const features=[],seen=new Set();
  for(const [name,value] of Object.entries(media)){
    const row=mediaFeaturesTable.find(([alias,css])=>name===css||name===alias);
    if(!row||!row[2].includes(value)||seen.has(row[1]))
      throw Error('Unsupported, duplicate or invalid media feature: '+name);
    seen.add(row[1]);
    features.push({name:row[1],value});
  }
  return features;
}
