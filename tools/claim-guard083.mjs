// Local admission evidence only. The browser still enforces its own permissions.
export function originalClaimGuard083(client, tabId, {requireOwned=false}={}) {
 const lease=client.leases?.get?.(tabId),session=client.session,connection=lease?.connectionDocument,generation=lease?.claimGeneration,owned=lease?.owned;
 const check=()=>{if(!lease||client.session!==session||client.leases.get(tabId)!==lease||lease.connectionDocument!==connection||lease.claimGeneration!==generation||lease.owned!==owned||(requireOwned&&owned!==true))throw Object.assign(Error('Original target claim changed before admission'),{code:'CLAIM_CHANGED',dispatch:'not-attempted',effectUnknown:false});};
 check();return {lease,session,connection,generation,check};
}
