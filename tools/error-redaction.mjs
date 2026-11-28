// Shared error projection leaf; no browser or registry imports.
export function redactError(text,secret=''){
 let raw=typeof text==='string'?text:typeof text==='number'||typeof text==='boolean'?String(text):'Unspecified non-text error';if(raw.length>16384)raw='Error message exceeds safe reporting budget; raw message omitted';
 let s=raw.replace(/\b(?:https?|wss?|chrome-extension):\/\/[^\s"'<>]+/gi,value=>{try{const u=new URL(value);u.username='';u.password='';if(u.search)u.search='?<redacted>';if(u.hash)u.hash='#<redacted>';return u.href;}catch{return '<redacted-url>';}})
  .replace(/(Authorization|Cookie|Set-Cookie)\s*[:=]\s*[^\r\n]*/gi,'$1: <redacted>')
  .replace(/\bBearer\s+[^\s"']+/gi,'Bearer <redacted>')
  .replace(/(mcpRelayUrl|token|access_token|code)=([^&\s"\\]+)/gi,'$1=<redacted>');
 if(secret)s=s.split(secret).join('<redacted>');
 return s.slice(0,2500);
}
