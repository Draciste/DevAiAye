// Geometry in CSS viewport coordinates. Bound both the match count and work
// on descendants. A hidden or unknown footprint cannot satisfy strict mode.
export function maskGeometry(nodes,limit){
 const matches=[],reason=new Set();
 const ep=Element.prototype,np=Node.prototype;
 const rect=node=>ep.getBoundingClientRect.call(node);
 const prop=(node,key)=>Reflect.get(ep,key,node);
 if(!nodes.length)reason.add('no-match');
 if(nodes.length>limit)reason.add('match-budget');
 let budget=2048;
 for(const el of nodes.slice(0,limit)){
  // Playwright's own overlay calls the instance method. A named form
  // control can shadow it even though the geometry is readable below.
  if(typeof el.getBoundingClientRect!=='function')reason.add('mask-provider-name-collision');
  const r=rect(el);
  const box={x:r.left,y:r.top,width:r.width,height:r.height};
  matches.push(box);
  if(![box.x,box.y,box.width,box.height].every(Number.isFinite)||!r.width||!r.height){
   reason.add('no-box');continue;
  }
  const outside=b=>b.width>0&&b.height>0&&(b.left<r.left-.01||b.top<r.top-.01||b.right>r.right+.01||b.bottom>r.bottom+.01);
  const stack=[el];
  while(stack.length){
   const n=stack.pop();
   if(--budget<0){reason.add('geometry-budget');break;}
   if(Reflect.get(np,'nodeType',n)===3){
    const range=document.createRange();range.selectNodeContents(n);
    if(outside(range.getBoundingClientRect()))reason.add('text-overflow');
   }else if(Reflect.get(np,'nodeType',n)===1){
    if(n!==el&&outside(rect(n)))reason.add('descendant-overflow');
    const style=getComputedStyle(n);
    if(prop(n,'scrollWidth')>prop(n,'clientWidth')+1&&['visible','unset'].includes(style.overflowX)&&prop(n,'clientWidth')||
       prop(n,'scrollHeight')>prop(n,'clientHeight')+1&&['visible','unset'].includes(style.overflowY)&&prop(n,'clientHeight'))
     reason.add('layout-overflow');
    if(['::before','::after'].some(p=>!['none','normal','""',"''",''].includes(getComputedStyle(n,p).content)))reason.add('generated-content');
    if(prop(n,'localName')==='slot')reason.add('slot-projection');
    const root=prop(n,'shadowRoot')??n;
    for(let child=Reflect.get(np,'firstChild',root);child;child=Reflect.get(np,'nextSibling',child)){
     if(stack.length>=budget){reason.add('geometry-budget');break;}
     stack.push(child);
    }
   }
  }
 }
 return {count:nodes.length,boxes:matches,issues:[...reason]};
}

export async function inspectMaskPixels(capture,request,bytes,width,height,sharp){
 const {mode,clip,mask,scale,maskPolicy,maskCounts}=request;
 const scope='Measured selector rectangles in this PNG only. Unrelated copies, other frames, visual effects and content outside those boxes may remain visible.';
 const result={policy:maskPolicy,scope,verified:false,state:'not-requested',selectors:[]};
 if(!mask.length)return result;
 const samples=capture.masks;
 const ratio=scale==='css'?1:capture.environment.dpr;
 const pos=capture.environment.position;
 const origin=mode==='element'?capture.box:mode==='clip'?clip:mode==='fullPage'?{x:-pos.x,y:-pos.y}:{x:0,y:0};
 let rgba,budget=2*width*height;
 for(let index=0;index<mask.length;index++){
  const first=samples?.before?.[index],last=samples?.after?.[index];
  const issues=new Set(first?.issues??['unmeasured']);
  if(!first||!last||JSON.stringify(first)!==JSON.stringify(last))issues.add('geometry-changed');
  if(maskCounts&&first?.count!==maskCounts[index])issues.add('count-mismatch');
  if(mode==='element'&&JSON.stringify(capture.box)!==JSON.stringify(samples?.elementAfter))issues.add('element-moved');
  const row={index,count:first?.count??null,boxes:first?.boxes??[],pixelsChecked:0,uncovered:0};
  if(maskCounts)row.expected=maskCounts[index];
  if(!row.count||row.count!==row.boxes.length)issues.add('incomplete');
  for(const box of row.boxes){
   const x=(box.x-origin.x)*ratio,y=(box.y-origin.y)*ratio,x2=x+box.width*ratio,y2=y+box.height*ratio;
   const left=Math.floor(x),right=Math.ceil(x2),top=Math.floor(y),bottom=Math.ceil(y2);
   if(![left,right,top,bottom].every(Number.isSafeInteger)||left<0||top<0||right>width||bottom>height||
      right<=left||bottom<=top){issues.add('outside-or-empty');continue;}
   budget-=(right-left)*(bottom-top);
   if(budget<0){issues.add('pixel-budget');continue;}
   if(rgba===undefined){
    try{
     const decoded=await sharp()(bytes,{limitInputPixels:request.maxPixels}).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
     rgba=decoded.info.width===width&&decoded.info.height===height&&decoded.info.channels===4?decoded.data:null;
    }catch{rgba=null;}
   }
   if(!rgba){issues.add('pixels-unavailable');continue;}
   for(let j=top;j<bottom;j++){
    for(let i=left;i<right;i++){
     const n=(j*width+i)*4;
     if(rgba[n]!==255||rgba[n+1]!==0||rgba[n+2]!==255||rgba[n+3]!==255)row.uncovered++;
     row.pixelsChecked++;
    }
   }
  }
  if(row.uncovered)issues.add('pixel-mismatch');
  row.issues=[...issues];row.verified=!issues.size&&row.pixelsChecked>0;result.selectors.push(row);
 }
 result.verified=result.selectors.every(row=>row.verified===true);
 result.state=result.verified?'measured-boxes-covered':'unverified';
 if(!result.verified)result.warning='Mask coverage is incomplete. Do not share this screenshot as redacted.';
 return result;
}
