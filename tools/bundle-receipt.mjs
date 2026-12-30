// The projection is local. Browser or provider errors cannot nominate paths
// to appear as another process's publication receipt.
const receipts=new WeakMap();
export function recordBundleError(error,receipt){
 const failure=error instanceof Error?error:new Error('Local bundle publication interrupted');
 const frozen=Object.freeze(receipt);
 receipts.set(failure,frozen);
 try{failure.publication=frozen;}catch{}
 return failure;
}
export function localBundleReceipt(error){
 return receipts.get(error);
}
