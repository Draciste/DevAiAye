import path from 'node:path';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const matrix = 'tests/offer-workflow.test.mjs';
const maintenance = 'tools/update/maintenance-tests.mjs';
export function readPlan(filename,expectedHash) {
  const raw=readFileSync(filename,'utf8');
  if(expectedHash && createHash('sha256').update(raw).digest('hex')!==expectedHash)
    throw Error('Qualification inventory changed after ZIP comparison.');
  const plan=parseUniqueJson(raw);
  return inventoryFor(plan);
}

export function parseUniqueJson(raw) {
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
  return plan;
}

function inventoryFor(plan) {
  const inventory=new Map();
  if(plan?.schema!==1 || Object.keys(plan).some(key=>!['schema','offers','files'].includes(key))||
      plan.offers!==undefined&&(!plan.offers||typeof plan.offers!=='object'||Array.isArray(plan.offers))||
      !plan.files||typeof plan.files!=='object' || Array.isArray(plan.files) || !Object.keys(plan.files).length)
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

// Guard direct registrations and simple immutable bindings. Runtime events
// still have to match the plan. Arbitrary JS and assertion quality need tests.
export function checkRegistrations(file,source,parse){
  const tree=parse(source,{ecmaVersion:'latest',sourceType:'module',locations:true});
  const fn=node=>['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(node?.type);
  const prop=node=>node.computed?node.property?.value:node.property?.name;
  const children=node=>Object.values(node).flat().filter(x=>typeof x?.type==='string');
  function resolve(node,scope,seen=new Set()){
    if(node?.type==='Identifier'){
      const ref=scope.get(node.name);
      if(!ref||seen.has(ref))return null;
      if(typeof ref==='string')return ref;
      seen.add(ref);return resolve(ref.node,ref.scope,seen);
    }
    if(node?.type==='MemberExpression' && ['test','it','default'].includes(prop(node))){
      const base=resolve(node.object,scope,seen);
      if(base==='module'||base==='register'||base==='context'&&prop(node)==='test')return 'register';
    }
    return fn(node)?node:null;
  }
  // Resolve only primitive comparisons. Never evaluate arbitrary source.
  function constant(test){
    if(test?.type==='Literal')return !!test.value;
    if(test?.type!=='BinaryExpression'||test.left.type!=='Literal'||test.right.type!=='Literal')return null;
    const a=test.left.value,b=test.right.value;
    if(typeof a!=='number'||typeof b!=='number')return null;
    switch(test.operator){
      case '>':return a>b;
      case '<':return a<b;
      case '>=':return a>=b;
      case '<=':return a<=b;
      case '===':return a===b;
      case '!==':return a!==b;
      default:return null;
    }
  }
  // Check direct vacuous assertions even after an unrelated call or await.
  // Never equate two property reads or calls. Accessors can have effects.
  function vacuous(node){
    if(node.type==='CallExpression'){
      const [a,b]=node.arguments,method=prop(node.callee);
      if(node.callee.object?.name==='assert'&&['equal','strictEqual','deepEqual','deepStrictEqual'].includes(method)){
        if(a?.type==='Identifier'&&b?.type==='Identifier'&&a.name===b.name)return true;
        if(a?.type==='Literal'&&b?.type==='Literal'&&Object.is(a.value,b.value))return true;
      }
      if(node.callee.name==='assert'||node.callee.object?.name==='assert'&&method==='ok'){
        if(a?.type==='Literal'&&a.value===true)return true;
        if(a?.type==='BinaryExpression'&&a.operator==='==='&&a.left.type==='Identifier'&&a.right.type==='Identifier'&&a.left.name===a.right.name)return true;
      }
    }
    return children(node).some(vacuous);
  }
  function effect(node){
    if(!node||fn(node))return false;
    if(node.type==='BlockStatement'){
      for(const statement of node.body){
        if(effect(statement))return true;
        if(statement.type==='ReturnStatement'||statement.type==='IfStatement'&&constant(statement.test)===true&&
          statement.consequent.type==='ReturnStatement')break;
      }
      return false;
    }
    if(node.type==='TryStatement'&&node.handler&&!node.handler.body.body.length)return effect(node.finalizer);
    if(['WhileStatement','ForStatement'].includes(node.type)&&constant(node.test)===false)return effect(node.init);
    if(node.type==='ForOfStatement'&&node.right.type==='ArrayExpression'&&!node.right.elements.length)return false;
    if(node.type==='LogicalExpression'&&constant(node.left)!==null&&['&&','||'].includes(node.operator))
      return constant(node.left)===(node.operator==='&&')&&effect(node.right);
    if(['IfStatement','ConditionalExpression'].includes(node.type)&&constant(node.test)!==null)return effect(constant(node.test)?node.consequent:node.alternate);
    if(node.type==='NewExpression'&&['Map','Set','Array','Object'].includes(node.callee.name)&&!node.arguments.length)return false;
    if(node.type==='ThrowStatement'||node.type==='NewExpression')return true;
    if(node.type==='CallExpression'){
      const method=prop(node.callee),args=node.arguments;
      if(fn(node.callee))return args.some(effect)||effect(node.callee.body);
      if(node.callee.object?.name==='console'&&['log','debug','info','warn','error'].includes(method))return args.some(effect);
      if(node.callee.object?.name==='Promise'&&method==='resolve')return args.some(effect);
      return true;
    }
    return children(node).some(effect);
  }
  const contexts=new Set();
  function visit(node,inherited){
    let scope=inherited;
    if(node.type==='Program'||node.type==='BlockStatement'){
      scope=new Map(scope);
      for(const item of node.body){
        if(item.type==='ImportDeclaration')for(const binding of item.specifiers){
          const fromTest=['node:test','test'].includes(item.source.value);
          scope.set(binding.local.name,fromTest?(binding.type==='ImportNamespaceSpecifier'?'module':
            binding.type==='ImportDefaultSpecifier'||['test','default','it'].includes(binding.imported?.name)?'register':null):null);
        }
        if(item.type==='FunctionDeclaration')scope.set(item.id.name,{node:item,scope});
        if(item.type==='VariableDeclaration')for(const {id,init} of item.declarations){
          if(id.name)scope.set(id.name,item.kind==='const'?{node:init,scope}:null);
        }
      }
    }else if(fn(node)){
      scope=new Map(scope);
      for(const param of node.params)if(param.name)scope.set(param.name,null);
      if(contexts.has(node)&&node.params[0]?.name)scope.set(node.params[0].name,'context');
    }
    if(node.type==='CallExpression'&&resolve(node.callee,scope)==='register'){
      const callback=resolve(node.arguments.at(-1),scope);
      if(!fn(callback)){
        const dynamic=['CallExpression','MemberExpression','ConditionalExpression'].includes(node.arguments.at(-1)?.type);
        throw Error((dynamic?'Unresolved test callback':'Missing test body')+': '+file+':'+node.loc.start.line);
      }
      if(vacuous(callback.body))throw Error('Missing test body or vacuous assertion: '+file+':'+node.loc.start.line);
      if(!effect(callback.body))throw Error('Missing test body: '+file+':'+node.loc.start.line);
      contexts.add(callback);
    }
    for(const child of children(node))visit(child,scope);
  }
  // The second pass covers named callbacks declared before their registration.
  const globals=new Map([['test','register'],['t','context']]);
  visit(tree,globals);visit(tree,globals);
}

function expectedSkip(file,name,reason){
  if(file===maintenance&&reason===true){
    if(process.platform!=='win32'&&[
      'Windows exclusive handles on individual installed components produce separate native evidence',
      'Windows native share lock blocks pointer publication and a subsequent retry succeeds'
    ].includes(name))return true;
    return process.platform!=='win32'&&process.getuid?.()===0&&
      name==='a real directory write denial leaves the selected release usable';
  }
  if(file==='tests/native-extension-lifecycle.test.mjs')return reason===true&&
    process.env.DEVAIAYE_TEST_NATIVE_EXTENSION!=='1'&&[
      'native extension cleanup waits for disconnect and removes only its owned document',
      'real companion distinguishes Page loss from actual tab removal without closing survivors',
      'real companion inventories a discarded tab without waking it and preserves the other PDF'
    ].includes(name);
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
    const pending=new Map(),issues=[],tests=[];
    // Only the top-level reporter owns this file, including when a test
    // exercises the reporter recursively with a different fixture plan.
    const output=!process.env.NODE_TEST_CONTEXT&&process.env.QUALIFICATION_EVIDENCE;
    const source=output?JSON.parse(process.env.QUALIFICATION_BUILD):{};
    for(const [file,remaining] of readPlan(process.env.QUALIFICATION_PLAN,source.planSha256)){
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
      if(!data.file||!data.line||data.details?.type==='suite'){
        if(type==='test:fail')issues.push('Unattributed failure: '+(data.file??'unknown file')+' '+(data.name??'unknown test'));
        continue;
      }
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
      const state=type!=='test:pass'?'failed':data.todo!==undefined?'todo':data.skip===undefined?'passed':
        expectedSkip(row.file,data.name,data.skip)?'expected-skip':'unexpected-skip';
      if(output)tests.push({file:row.file,key,state});
      if(!['passed','expected-skip'].includes(state))issues.push('Not passed: '+row.file+' '+key+' '+state);
    }
    for(const row of pending.values())if(row.children.size)issues.push('Missing parent event in '+row.file);
    for(const {file,remaining} of pending.values())if(remaining.size)
      issues.push(file+' missing '+remaining.size+' '+JSON.stringify([...remaining].slice(0,5)));
    if(output){
      for(const {file,remaining} of pending.values())for(const key of remaining)tests.push({file,key,state:'missing'});
      const report={schema:1,...source,node:process.version,platform:process.platform,arch:process.arch,
        nativeRequested:process.env.DEVAIAYE_TEST_NATIVE_EXTENSION==='1',
        outcome:issues.length?'incomplete':'complete',issueCount:issues.length,tests};
      writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
    }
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
