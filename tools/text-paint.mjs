// Passed explicitly to the renderer. These are reasons to withhold a
// visual claim. An empty result is not pixel or server confirmation.
export function paintRisk(owner,rect,obscured,parent,strict){
 const ink=getComputedStyle(owner);
 const fill=ink.webkitTextFillColor||ink.color;
 const alpha=color=>Number(/^rgba\([^)]*,\s*([\d.]+)\)$/u.exec(color)?.[1]??(color==='transparent'?0:1));
 let opacity=alpha(fill),backdrop='',unknown=false;
 const opaque=css=>css?.backgroundImage==='none'&&/^rgb\(/u.test(css.backgroundColor);
 const centerX=(rect.left+rect.right)/2,centerY=(rect.top+rect.bottom)/2;
 for(let el=owner,depth=0;el;el=parent(el)){
  if(el.nodeType!==1)continue;
  if(++depth>256)return 'paint-depth';
  const css=getComputedStyle(el);
  if(css.display==='contents')continue;
  opacity*=Number(css.opacity||1);
  for(const m of (css.filter||'').matchAll(/opacity\(([\d.]+)(%)?\)/gu))opacity*=Number(m[1])/(m[2]?100:1);
  if(opacity<.01)return 'negligible-opacity';
  if(obscured(css)){
   // Only the fully opaque plateau of a single, axis-aligned alpha
   // gradient counts. Never treat a partially faded glyph as certain.
   if(!css.maskImage||css.maskImage==='none'||!['alpha','match-source'].includes(css.maskMode)||
      css.maskComposite!=='add'||css.maskSize!=='auto'||css.maskPosition!=='0% 0%'||
      css.maskOrigin!=='border-box'||css.maskClip!=='border-box'||css.transform!=='none'||
      css.maskImage.length>1024||el.getClientRects().length!==1)return 'mask-unverified';
   const image=css.maskImage.replace(/rgb\(\d+, \d+, \d+\)/gu,'solid')
    .replace(/rgba\(\d+, \d+, \d+, 0\)/gu,'clear');
   const gradient=/^linear-gradient\((?:(to right|90deg|to bottom|180deg), )?((?:solid|clear) .+)\)$/u.exec(image);
   if(!gradient)return 'mask-unverified';
   const horizontal=['to right','90deg'].includes(gradient[1]);
   const b=el.getBoundingClientRect(),size=horizontal?b.width:b.height;
   if(!size||Math.abs(size-(horizontal?el.offsetWidth:el.offsetHeight))>1)return 'mask-unverified';
   const from=horizontal?rect.left-b.left:rect.top-b.top;
   const to=horizontal?rect.right-b.left:rect.bottom-b.top;
   let last=-1,previous=false,inside=false;
   for(const stop of gradient[2].split(', ')){
    const match=/^(solid|clear) (?:(\d+(?:\.\d+)?)(px|%)|calc\(100% - (\d+(?:\.\d+)?)px\))$/u.exec(stop);
    if(!match)return 'mask-unverified';
    const end=match[4]?size-Number(match[4]):Number(match[2])*(match[3]==='%'?size/100:1);
    if(end<last||end<0||end>size)return 'mask-unverified';
    if(previous&&match[1]==='solid'&&from>=last&&to<=end)inside=true;
    previous=match[1]==='solid';last=end;
   }
   if(!inside)return 'mask-unverified';
  }
  if(!strict)continue;
  if(!backdrop&&!unknown){
   if(opaque(css))backdrop=css.backgroundColor;
   else if(css.backgroundImage!=='none'||alpha(css.backgroundColor)>0)unknown=true;
  }
  // An opaque generated cover can have the same hit target as its owner.
  if(css.position!=='static'){
   const cover=getComputedStyle(el,'::after');
   if(cover.content!=='none'&&cover.content!=='normal'&&cover.display!=='none'&&cover.visibility==='visible'&&
      cover.position==='absolute'&&cover.opacity==='1'&&cover.transform==='none'&&
      [cover.top,cover.bottom,cover.left,cover.right].every(x=>x==='0px')&&
      !cover.zIndex.startsWith('-')&&opaque(cover)){
    const b=el.getBoundingClientRect();
    if(centerX>=b.left&&centerX<b.right&&centerY>=b.top&&centerY<b.bottom)return 'opaque-overlay';
   }
  }
 }
 if(!strict)return null;
 if(!backdrop&&!unknown&&!/dark/u.test(getComputedStyle(document.documentElement).colorScheme))backdrop='rgb(255, 255, 255)';
 if(fill===backdrop&&!unknown&&ink.textShadow==='none'&&(!ink.webkitTextStrokeWidth||ink.webkitTextStrokeWidth==='0px'))return 'same-ink-and-background';
 // Hit testing outside the viewport is meaningless. Ignore transparent
 // event interceptors and relatives in the composed tree.
 if(centerX>=0&&centerY>=0&&centerX<innerWidth&&centerY<innerHeight&&typeof document.elementFromPoint==='function'){
  const front=document.elementFromPoint(centerX,centerY);
  if(front&&front!==owner&&!owner.contains(front)&&!front.contains(owner)){
   let related=false;
   for(let p=owner;p;p=parent(p))if(p===front){related=true;break;}
   if(!related){
    const fg=getComputedStyle(front);
    if(opaque(fg)&&fg.opacity==='1'&&fg.visibility==='visible')return 'opaque-overlay';
   }
  }
 }
 return null;
}
