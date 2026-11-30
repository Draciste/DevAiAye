// Emitted in Playwright's command realm. Browser-page globals belong inside evaluate().
export const targetClock = `const hasMonotonicClock=typeof performance==='object'&&typeof performance?.now==='function';
const now=hasMonotonicClock?()=>performance.now():(()=>{let recent=Date.now();return ()=>recent=Math.max(recent,Date.now());})();
const pause=typeof setTimeout==='function'?ms=>new Promise(resolve=>setTimeout(resolve,ms)):ms=>target.waitForTimeout(ms);`;
