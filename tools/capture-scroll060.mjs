// Serialized into the page by prepareCapture. Native access also handles ordinary
// HTMLFormElement named properties; patched page prototypes are outside this guard.
export function captureScroll060(o) {
  if (String(performance.timeOrigin) !== o.doc || o.url !== undefined && location.href !== o.url) throw Error('Document changed');
  if (o.action === 'cleanup') {
    const d = Object.getOwnPropertyDescriptor(globalThis, o.key);
    if (!d) return {cleaned:true};
    if (!d.value || d.value.token !== o.key) throw Error('Ownership marker changed');
    delete globalThis[o.key];
    return {cleaned:!Object.hasOwn(globalThis,o.key)};
  }
  let e;
  if (o.strategy === 'document') e = document.scrollingElement;
  else {
    const a = Document.prototype.querySelectorAll.call(document,o.selector);
    if (a.length !== 1) throw Error('Container selector must match exactly one element');
    e = a[0];
  }
  if (!e) throw Error('Scroll target unavailable');
  const descriptor = key => {
    for (let p = Element.prototype; p; p = Object.getPrototypeOf(p)) {
      const d = Object.getOwnPropertyDescriptor(p,key);
      if (d) return d;
    }
    throw Error('Native scroll accessor unavailable');
  };
  const read = () => {
    const r = {};
    for (const [name,key] of Object.entries({x:'scrollLeft',y:'scrollTop',height:'scrollHeight',clientHeight:'clientHeight'})) {
      const get = descriptor(key).get;
      if (!get) throw Error('Native scroll getter unavailable');
      r[name] = get.call(e);
      if (typeof r[name] !== 'number' || !Number.isFinite(r[name]) || (name !== 'x' && name !== 'y' && r[name] < 0)) throw Error('Invalid native scroll geometry');
    }
    return r;
  };
  const before = read();
  if (o.action === 'init') {
    if (Object.hasOwn(globalThis,o.key)) throw Error('Ownership marker collision');
    Object.defineProperty(globalThis,o.key,{value:{element:e,token:o.key},configurable:true});
  } else if (globalThis[o.key]?.token !== o.key || globalThis[o.key]?.element !== e) throw Error('Scroll target changed');
  if (o.action !== 'set') return before;
  if (o.expected && (o.expected.x !== before.x || o.expected.y !== before.y)) return {...before, applied:false, reason:'position-changed'};
  if (typeof o.y !== 'number' || !Number.isFinite(o.y)) throw Error('Invalid scroll destination');
  const scroll = Object.getOwnPropertyDescriptor(Element.prototype,'scrollTo')?.value;
  if (typeof scroll !== 'function') throw Error('Native instant scroll unavailable');
  // The scrollTop setter uses auto behavior and can start a smooth animation.
  // Avoid reporting no-progress/not-needed while an owned animation is pending.
  scroll.call(e,{top:o.y,left:before.x,behavior:'instant'});
  return {...read(), applied:true};
}
