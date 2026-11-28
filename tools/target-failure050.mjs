// Diagnostic only. Error text is untrusted; never return its paths, queries or fragments.
// The referenced extension origin is an association in an error, not target identity.
export function targetFailure050(errorText, expectedTarget){
 if(typeof errorText!=='string')return null;
 // Limit work and output even if a provider returns an unexpectedly large error.
 const input=errorText.slice(0,65536),origins=[];
 const re=/(?:^|[^A-Za-z0-9+.-])(chrome-extension:\/\/[a-p]{32})(?=$|[\s/\?#:),;\]}>"'\\])/gi;


 let expectedOrigin=null;const raw=typeof expectedTarget==='string'?expectedTarget:expectedTarget?.url;
 if(typeof raw==='string'&&raw.length<=8192){try{const u=new URL(raw);if(['http:','https:','chrome-extension:'].includes(u.protocol)&&u.hostname&&!u.username&&!u.password)expectedOrigin=u.protocol==='chrome-extension:'?'chrome-extension://'+u.host:u.origin;}catch{}}
 let expectedMatched=false,originsTruncated=false;
 for(const m of input.matchAll(re)){
  const origin=m[1].toLowerCase();
  if(origin===expectedOrigin)expectedMatched=true;
  if(!origins.includes(origin)){if(origins.length<4)origins.push(origin);else originsTruncated=true;}
 }
 if(!origins.length)return null;
 return {kind:'target-failure-diagnostic050',expectedOrigin,referencedExtensionOrigins:origins,relationship:expectedOrigin?(expectedMatched?'referenced-origin-matches-expected':errorText.length>input.length?'expected-origin-not-observed-in-prefix':'referenced-origin-differs-from-expected'):'unknown',meaning:'Origins mentioned in error text only; actual target identity, extension execution, causation and interference are not established.',next:'Inspect the same target and, if needed, use bounded addon interference diagnostics; do not replay an uncertain effect.',coverage:{errorCharsScanned:input.length,inputTruncated:errorText.length>input.length,maxOrigins:4,originsTruncated,redaction:'origins only; no URL credentials, path, query or fragment'}};
}
