async page => {
  // Replace this JSON string marker in a trusted task copy; see CAPABILITY_RECOVERY.md.
  const options = "__DEVAIAYE_OPTIONS__";
  if (!options || typeof options !== 'object') throw new Error('Explicit task options required');
  const {expectedUrl,hostSelector,inputId,text,resultSelector,expectedResult} = options;
  if (![expectedUrl,hostSelector,inputId,text,resultSelector,expectedResult].every(x=>typeof x==='string') || !expectedUrl || !hostSelector || !inputId || !resultSelector || !text || text.length>4096)
    throw new Error('Invalid bounded task options');
  if (page.url()!==expectedUrl) throw new Error('Unexpected current page');
  const result=page.locator(resultSelector);
  const documentVersion=await page.evaluate(()=>String(performance.timeOrigin));
  if(await result.count()!==1)throw Error('Expected one application result');
  const beforeResult=await result.textContent({timeout:2000});
  if(beforeResult===expectedResult)throw new Error('Expected result already present; choose a distinguishing postcondition');
  const welcomes=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));
  if(welcomes.length!==1)throw new Error('Ambiguous owned connection page');
  const proof=await welcomes[0].evaluate(async ({expectedUrl,documentVersion,hostSelector,inputId,text})=>{
    const self=await chrome.tabs.getCurrent();
    const status=await chrome.runtime.sendMessage({type:'getConnectionStatus'});
    const groups=status.connections.filter(c=>c.connectedTabIds.includes(self.id));
    if(groups.length!==1)throw new Error('Ambiguous connection ownership');
    const tabs=await Promise.all(groups[0].connectedTabIds.map(id=>chrome.tabs.get(id)));
    const matches=tabs.filter(t=>t.url===expectedUrl);
    if(matches.length!==1)throw new Error('Ambiguous owned target');
    const target={tabId:matches[0].id};
    const send=(method,params)=>chrome.debugger.sendCommand(target,method,params);
    const checkDocument=async()=>{
      const fresh=await chrome.tabs.get(target.tabId);
      const sample=await send('Runtime.evaluate',{expression:'String(performance.timeOrigin)',returnByValue:true});
      if(fresh.url!==expectedUrl||sample.exceptionDetails||sample.result?.value!==documentVersion)
        throw new Error('Original target document no longer matches');
    };
    await checkDocument();
    // Existing attachment only; do not request a browser target or change permissions.
    const {root}=await send('DOM.getDocument',{depth:0,pierce:false});
    const hosts=await send('DOM.querySelectorAll',{nodeId:root.nodeId,selector:hostSelector});
    if(hosts.nodeIds.length!==1)throw new Error('Expected one accessible host');
    const {node}=await send('DOM.describeNode',{nodeId:hosts.nodeIds[0],depth:16,pierce:true});
    const found=[];let count=0;
    function visit(n,closed){
      if(++count>10000)throw new Error('Scoped DOM observation budget exceeded');
      closed=closed||n.shadowRootType==='closed';
      const a=n.attributes||[],attrs={};for(let i=0;i<a.length;i+=2)attrs[a[i]]=a[i+1];
      if(closed&&n.nodeName==='INPUT'&&attrs.id===inputId)found.push(n);
      for(const k of ['children','shadowRoots'])for(const child of n[k]||[])visit(child,closed);
    }
    visit(node,false);
    if(found.length!==1||!found[0].backendNodeId)throw new Error('Expected one scoped closed-root input');
    const resolved=await send('DOM.resolveNode',{backendNodeId:found[0].backendNodeId});
    const objectId=resolved.object?.objectId;if(!objectId)throw new Error('Input object unavailable');
    try{
      const state=await send('Runtime.callFunctionOn',{objectId,functionDeclaration:'function(){return {type:this.type,disabled:this.disabled,readOnly:this.readOnly,empty:this.value==="",connected:this.isConnected};}',returnByValue:true});
      const s=state.result?.value;
      if(!s||!s.connected||s.disabled||s.readOnly||!s.empty||!['text','search','email','url','tel'].includes(s.type))throw new Error('Only empty enabled ordinary text inputs are qualified');
      await checkDocument();
      const pushed=await send('DOM.pushNodesByBackendIdsToFrontend',{backendNodeIds:[found[0].backendNodeId]});
      const nodeId=pushed.nodeIds?.[0];if(!nodeId)throw new Error('Input node unavailable');
      await send('DOM.focus',{nodeId});
      await checkDocument();
      await send('Input.insertText',{text});
      const value=await send('Runtime.callFunctionOn',{objectId,functionDeclaration:'function(){return this.value;}',returnByValue:true});
      if(value.result?.value!==text)throw new Error('Input effect did not match; reconcile before retry');
      return {used_existing_page_target:true,closed_root_seen:true,unique_host:true,unique_input:true,input_value_matched:true,extra_attachment_requested:false};
    } finally { await send('Runtime.releaseObject',{objectId}).catch(()=>{}); }
  },{expectedUrl,documentVersion,hostSelector,inputId,text});
  if(page.url()!==expectedUrl)throw new Error('Page navigated; reconcile before retry');
  const end=performance.now()+2500;
  let applicationState='not-observed';
  do {
    const current=await page.evaluate(()=>String(performance.timeOrigin)).catch(()=>null);
    if(current!==documentVersion||page.url()!==expectedUrl){applicationState='source-changed';break;}
    if(await result.count()===1){
      const sample=await result.evaluate(node=>({value:node.textContent,document:String(performance.timeOrigin),url:location.href})).catch(()=>null);
      if(sample?.document===documentVersion&&sample.url===expectedUrl&&sample.value===expectedResult){applicationState='observed';break;}
    }
    await new Promise(resolve=>setTimeout(resolve,50));
  } while(performance.now()<end);
  return {...proof,command:'returned',application_before_different:true,application_state:applicationState,causality:'not-established'};
}
