// Keep offsets and budgets in UTF-16 code units, moving split boundaries inward.
export function splitsSurrogatePair(text,offset){
 const high=text.charCodeAt(offset-1),low=text.charCodeAt(offset);
 return high>=0xd800&&high<=0xdbff&&low>=0xdc00&&low<=0xdfff;
}

export function sliceUTF16(text,start,end){
 const normalize=offset=>{const index=Math.trunc(Number(offset))||0;return index<0?Math.max(0,text.length+index):Math.min(index,text.length);};
 start=normalize(start);
 end=end===undefined?text.length:normalize(end);
 if(splitsSurrogatePair(text,start))start++;
 if(splitsSurrogatePair(text,end))end--;
 return text.slice(start,end);
}

// Self-contained for use in serialized browser and Playwright functions.
export function prefixUTF16(text,limit){
 let end=Math.min(text.length,limit);
 const high=text.charCodeAt(end-1),low=text.charCodeAt(end);
 if(high>=0xd800&&high<=0xdbff&&low>=0xdc00&&low<=0xdfff)end--;
 return text.slice(0,end);
}

// JSON Schema's maxLength counts code points, independent of UTF-16 offsets.
export function withinCodePoints(text,max){
 if(typeof text!=='string'||text.length>2*max)return false;
 if(text.length<=max)return true;
 let count=0;
 for(const _ of text)if(++count>max)return false;
 return true;
}

export function requireCodePointText(value,field,limit){
 if(typeof value!=='string'||!value.trim()||!withinCodePoints(value,limit)){
  throw Object.assign(Error('Invalid '+field+'; use nonblank text within '+limit+' Unicode code points'),{
   code:'INVALID_TEXT_INPUT',dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{field,unit:'unicode-code-points',limit}
  });
 }
}

// Require a real identity witness without changing a single code point.
// Kept self-contained for serialization into page functions.
export function hasIdentityText(value){
 return typeof value==='string' && value.isWellFormed() &&
   /[^\s\p{Default_Ignorable_Code_Point}\p{Cc}]/u.test(value);
}
