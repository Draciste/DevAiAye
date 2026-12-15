import path from 'node:path';
import { readFileSync, realpathSync } from 'node:fs';

const matrix = 'tests/offer-workflow.test.mjs';
const maintenance = 'tools/update/maintenance-tests.mjs';
export function readPlan(filename) {
  const raw=readFileSync(filename,'utf8');
  const plan=JSON.parse(raw);
  // Syntax is already validated. Check object-local keys before using the
  // last-wins projection, including alternate JSON escapes of the same key.
  const scopes=[];
  for(const [part] of raw.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}]/g)){
    if(part==='{')scopes.push(new Set());
    else if(part==='}')scopes.pop();
    else if(part.endsWith(':')){
      const key=JSON.parse(part.slice(0,-1)),keys=scopes.at(-1);
      if(keys.has(key))throw Error('duplicate plan key '+key);
      keys.add(key);
    }
  }
  const inventory=new Map();
  if(plan?.schema!==1 || !plan.files || Array.isArray(plan.files) || !Object.keys(plan.files).length)
    throw Error('Invalid test plan');
  for(const [file,cases] of Object.entries(plan.files)){
    if(!Array.isArray(cases)||!cases.length||cases.some(id=>typeof id!=='string'||!/^\d+ \S/.test(id))||
        new Set(cases).size!==cases.length)throw Error('Missing or duplicate test identities: '+file);
    inventory.set(file,new Set(cases));
  }
  const offers=Object.entries(plan.offers??{});
  if(inventory.has(matrix)!==Boolean(offers.length))throw Error('Missing offer cases or suite');
  for(const [id,decision] of offers){
    if(!/^[a-zA-Z0-9-]+$/.test(id)||!['allow','block'].includes(decision))throw Error('Invalid offer identity: '+id);
    for(const source of ['rendered-text','native-aria','price-parts'])for(const kind of ['strict','partial']){
      const key='1 '+[id,source,kind,decision].join('/');
      if(inventory.get(matrix).has(key))throw Error('Duplicate offer case: '+key);
      inventory.get(matrix).add(key);
    }
  }
  return inventory;
}

// A Node test without a callback can pass. Check direct registrations as well
// as the actual events. This guard does not measure assertion quality.
export function checkRegistrations(file,source,parse){
  const stack=[parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true})];
  const names=new Set(['test']),functions=new Map();
  for(const item of stack[0].body){
    if(item.type==='ImportDeclaration'&&item.source.value==='node:test'){
      for(const binding of item.specifiers)if(binding.type==='ImportDefaultSpecifier'||binding.imported?.name==='test')names.add(binding.local.name);
    }
    if(item.type==='FunctionDeclaration')functions.set(item.id.name,item);
    if(item.type==='VariableDeclaration')for(const {id,init} of item.declarations){
      if(init?.type==='Identifier'&&names.has(init.name))names.add(id.name);
      if(['FunctionExpression','ArrowFunctionExpression'].includes(init?.type))functions.set(id.name,init);
    }
  }
  while(stack.length){
    const node=stack.pop();
    if(node.type==='CallExpression'&&(names.has(node.callee.name)||node.callee.property?.name==='test'&&node.callee.object?.name==='t')){
      const last=node.arguments.at(-1),callback=last?.type==='Identifier'?functions.get(last.name):last;
      const body=callback?.body?.type==='BlockStatement'?callback.body.body:null;
      const first=body?.find(s=>s.type!=='EmptyStatement');
      if(node.arguments.length<2||!['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(callback?.type)||
          (body&&(!first||first.type==='ReturnStatement'&&!first.argument)))
        throw Error('Missing test body: '+file+':'+node.loc.start.line);
    }
    for(const child of Object.values(node))if(Array.isArray(child)){
      for(const value of child)if(value?.type)stack.push(value);
    }else if(child?.type)stack.push(child);
  }
}

function expectedSkip(file,name,reason){
  if(file===maintenance){
    if(process.platform!=='win32'&&[
      'Windows exclusive handles on individual installed components produce separate native evidence',
      'Windows native share lock blocks pointer publication and a subsequent retry succeeds'
    ].includes(name))return true;
    return process.platform!=='win32'&&process.getuid?.()===0&&
      name==='a real directory write denial leaves the selected release usable';
  }
  if(file==='tests/native-extension-lifecycle.test.mjs')return process.env.DEVAIAYE_TEST_NATIVE_EXTENSION!=='1';
  if(file==='tests/release086-artifacts-and-field.test.mjs')return process.platform==='win32'&&
    name==='leaf links are rejected without publishing a derived artifact'&&reason==='Windows file-symlink privilege unavailable';
  return file==='tests/release085-local-security.test.mjs'&&
    name==='Node asset scope permits a selected IPv6 loopback literal without DNS'&&reason==='Host has no IPv6 loopback support';
}

export default async function* qualify(events) {
  const resolved = new Map();
  function fileIdentity(file) {
    const absolute = path.resolve(file);
    if (!resolved.has(absolute)) {
      try { resolved.set(absolute, realpathSync.native(absolute)); }
      catch { resolved.set(absolute, absolute); }
    }
    return resolved.get(absolute);
  }
  if(process.env.QUALIFICATION_PLAN){
    const pending=new Map(),issues=[];
    for(const [file,remaining] of readPlan(process.env.QUALIFICATION_PLAN)){
      const id=fileIdentity(file);
      if(pending.has(id))throw Error('Aliased qualification path '+file);
      // The inventory uses preorder. Node reports completed subtests first.
      const parents=new Map(),lineage=[];
      for(const key of remaining){
        const depth=Number(key.split(' ',1)[0]);
        if(depth>lineage.length)throw Error('Missing parent for '+key);
        if(depth)parents.set(key,lineage[depth-1]);
        lineage.length=depth;
        lineage.push(key);
      }
      pending.set(id,{file,remaining,parents,children:new Map()});
    }
    for await(const {type,data} of events){
      if(type!=='test:pass'&&type!=='test:fail')continue;
      if(!data.file||!data.line||data.details?.type==='suite')continue;
      const row=pending.get(fileIdentity(data.file));
      const key=data.nesting+' '+data.name;
      if(!row||!row.remaining.delete(key)){
        issues.push('Unexpected or duplicate: '+data.file+' '+key);
        continue;
      }
      const waiting=row.children.get(data.nesting+1)??[];
      for(const child of waiting)if(row.parents.get(child)!==key)
        issues.push('Wrong parent for '+child+' under '+key);
      row.children.delete(data.nesting+1);
      if(data.nesting){
        if(!row.children.has(data.nesting))row.children.set(data.nesting,[]);
        row.children.get(data.nesting).push(key);
      }
      if(type!=='test:pass'||data.todo!==undefined||
        (data.skip!==undefined&&!expectedSkip(row.file,data.name,data.skip)))
        issues.push('Not passed: '+row.file+' '+key);
    }
    for(const row of pending.values())if(row.children.size)issues.push('Missing parent event in '+row.file);
    for(const {file,remaining} of pending.values())if(remaining.size)
      issues.push(file+' missing '+remaining.size+' '+JSON.stringify([...remaining].slice(0,5)));
    if(issues.length){
      process.exitCode=1;
      yield 'Qualification lacks an executed passing test in: '+issues.slice(0,30).join('\n')+'\n';
    }
    return;
  }
  const pending = new Set(JSON.parse(process.env.QUALIFICATION_TEST_FILES).map(fileIdentity));
  const named = new Map(Object.entries(JSON.parse(process.env.QUALIFICATION_TEST_NAMES??'{}'))
    .map(([file,names])=>[fileIdentity(file),new Set(Array.isArray(names)?names:[names])]));
  for await (const { type, data } of events) {
    if (type !== 'test:pass' || data.skip !== undefined || data.todo !== undefined ||
        data.details?.type === 'suite' || !data.line || !data.file) continue;
    const file=fileIdentity(data.file);
    const remaining=named.get(file);
    remaining?.delete(data.name);
    if(!remaining?.size)pending.delete(file);
  }
  if (pending.size) {
    process.exitCode = 1;
    yield 'Qualification lacks an executed passing test in: ' +
      JSON.stringify([...pending].map(file => path.relative(process.cwd(), file))) + '\n';
    for (const file of pending) {
      if(named.get(file)?.size)yield 'Required tests in '+path.relative(process.cwd(),file)+': '+JSON.stringify([...named.get(file)])+'\n';
    }
  }
}
