import {lookup} from 'node:dns';
import {BlockList,isIP} from 'node:net';

// Conservative asset policy: IANA special-purpose ranges, multicast, transition
// ranges and the Azure platform virtual IP are outside public asset scope.
const special4=new BlockList(),special6=new BlockList(),loopback4=new BlockList(),global6=new BlockList();
for(const [address,prefix] of [
 ['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['168.63.129.16',32],['169.254.0.0',16],
 ['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.31.196.0',24],['192.52.193.0',24],
 ['192.88.99.0',24],['192.168.0.0',16],['192.175.48.0',24],['198.18.0.0',15],
 ['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]
])special4.addSubnet(address,prefix,'ipv4');
for(const [address,prefix] of [
 ['2001::',23],['2001:db8::',32],['2002::',16],['2620:4f:8000::',48],['3fff::',20]
])special6.addSubnet(address,prefix,'ipv6');
loopback4.addSubnet('127.0.0.0',8,'ipv4');
global6.addSubnet('2000::',3,'ipv6');

function assetHostname(url){
 return url.hostname.replace(/^\[|\]$/g,'');
}

export function classifyAssetAddress(address){
 const family=isIP(address);
 if(family===4){
  if(loopback4.check(address,'ipv4'))return 'loopback';
  return special4.check(address,'ipv4')?'special-use':'public';
 }
 if(family===6){
  if(address.includes('%'))return 'special-use';
  // Canonicalize valid IPv6 spellings for the loopback comparison only.
  if(new URL('http://['+address+']').hostname==='[::1]')return 'loopback';
  return global6.check(address,'ipv6')&&!special6.check(address,'ipv6')?'public':'special-use';
 }
 return 'invalid';
}

function isLocalAssetHostname(hostname){
 const normalized=hostname.toLowerCase().replace(/\.+$/,'');
 const localSuffixes=['localhost','local','home.arpa','internal','invalid','onion','test'];
 return !normalized.includes('.')||localSuffixes.some(suffix=>normalized===suffix||normalized.endsWith('.'+suffix));
}

function scopedDestinationError(){
 return Object.assign(Error('Asset destination is outside the permitted address scope'),{
  code:'ASSET_DESTINATION_OUT_OF_SCOPE',destinationDispatch:'not-attempted'
 });
}

// Local fixture scope is limited to directly selected loopback literals and an
// entirely loopback allowlist. DNS names can never opt into the local exception.
export function permitsLoopbackAssets(initial,requestedURL,allowedOrigins){
 // WHATWG URL normalization also accepts abbreviated or alternate IPv4
 // spellings. These do not constitute an explicit loopback selection.
 const authority=/^https?:\/\/(\[[^\]]+\]|[^:/\\?#]+)(?=[:/\\?#]|$)/i.exec(String(requestedURL))?.[1];
 const literal=authority?.replace(/^\[|\]$/g,'');
 return classifyAssetAddress(literal)==='loopback'&&classifyAssetAddress(assetHostname(initial))==='loopback'&&allowedOrigins.every(origin=>{
  try{
   const parsed=new URL(origin);
   return parsed.origin===origin&&classifyAssetAddress(assetHostname(parsed))==='loopback';
  }
  catch{return false;}
 });
}

export function scopedAssetLookup(url,{allowLoopback,checkDispatch}){
 const hostname=assetHostname(url),kind=classifyAssetAddress(hostname);
 if(kind==='public'||kind==='loopback'&&allowLoopback)return undefined;
 if(kind!=='invalid'||isLocalAssetHostname(hostname))throw scopedDestinationError();
 // Node connects using only the validated records returned by this lookup.
 // A mixed answer is rejected as a whole, including for single-family callers.
 return (requested,options,callback)=>{
  if(requested!==hostname)return callback(scopedDestinationError());
  lookup(hostname,{all:true},(error,records)=>{
   if(error)return callback(error);
   if(!records.length||records.some(({address,family})=>isIP(address)!==family||classifyAssetAddress(address)!=='public'))
    return callback(scopedDestinationError());
   const eligible=options.family?records.filter(record=>record.family===options.family):records;
   if(!eligible.length)return callback(scopedDestinationError());
   try{checkDispatch();}catch(e){return callback(e);}
   if(options.all)return callback(null,eligible);
   const [{address,family}]=eligible;
   return callback(null,address,family);
  });
 };
}
