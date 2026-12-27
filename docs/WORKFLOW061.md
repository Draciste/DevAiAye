# Resuming and comparing workflows

## Site adapters and acquisition

`runSiteAdapter` checks the supplied adapter, source origin and authentication
indicators on a claimed target. Keep the adapter ID, revision, record key,
data scope and pagination policy with the extraction recipe. An indicator is
not an account identity. Store only reviewed adapters with `saveSiteAdapter`.
Retrieve their exact revision with `loadSiteAdapter` before use.

`processAcquisitionQueue` takes a private directory, queue ID and explicit
items. Apply limits and a per-source interval. Use a task-owned tab for
opted-in navigation. Verify the destination after navigation. A missing or
unstable key leaves the entire affected page `partial` and `provisional`.
Its rows are retained without advancing the cross-page deduplication index.
Use `readQueue061` for the recorded item and page its results. Investigate
an uncertain effect before selecting an explicit resolution with
`resolveQueue061`. Never infer that an interrupted action did nothing.

## Validated plan cache

Choose guards **before** the first persistent run. This example assumes a
claimed tab, a unique current account and a record whose ID is B1. Adapt the
selectors and the independent postcondition to the actual authorized page.

```js
const auth = {selectors:{loggedIn:'.user'}, expected:'logged-in-indicator'}
const guard = {
  auth,
  authRecordRecipe:{rowSelector:'.user', fields:{owner:{selector:'b'}}},
  recordRecipe:{rowSelector:'section', fields:{rid:{selector:'b'}, label:{selector:'em'}}},
  recordKey:'rid', recordValue:'B1', condition:{selector:'.ready', count:1}
}
const workflowOptions = {persist:true, auth, sourcePolicy:'document', minIntervalMs:0}
const plan = {preset:'read', steps:[{
  id:'current', kind:'read', method:'readPage',
  args:{selector:'#data', collectControls:false}
}]}
const first = {...workflowOptions, plan, runId, validationGuard:guard}
const checked = await client.batchPreflight(tabId, first)
const observed = await client.runWorkflow(tabId, {...first, plan:checked.plan})
if (observed.status !== 'completed') throw Error('Review the original run')
const cache = await client.saveValidatedPlan(tabId, {
  plan:checked.plan, checkpointDirectory, guard, workflowOptions
})
```

Use a fresh `runId` and its actual checkpoint directory. Keep the compiled plan,
options, saved guard and original result files. The account extraction must
return one complete nonempty row. The record extraction must identify one
matching record. A changed account, changed record under the same ID, changed
document or uncertain checkpoint invalidates reuse. A checkpoint that did not
observe the original guard cannot be upgraded by observing the current page.
For a new authorized run use `runValidatedPlan(tabId, {cache, runId: newId})`.
Initial fields can change after an action. Its postcondition must still be
verified. These checks do not prove continuous identity between observations.

## Export and independent comparison

`exportWorkflow061({plan, checkpointDirectory, expectations})` returns a
version 2 template with placeholders. For example, select
`[{stepId:'current', path:['text']}]` for a `readPage` step. Paths are relative
to the recorded step result. An optional `equals` must agree with the original
result. An export without a selected result remains a template only.
Review names, field paths and any shared data before transfer.

Bind every slot with `bindWorkflow061({recipe, values})`. Changing inputs
requires explicit review and `approveChangedValues:true`. Binding is not a
successful rerun. Collect a new completed checkpoint under a new ID and use
`local.compareWorkflow061` with `recipe`, `baselinePlan`, `baselineDirectory`,
`currentPlan` and `currentDirectory`. Supply approval for deliberate changes.
Compare the selected results, including a different value under the same step
ID. A digest ties the reference to local files. It does not certify external
facts. Version 1 exports can only supply a template. For either version, if
the original digest is missing or fails to match, review the entire template
and the supplied values before approving the binding. A matching digest
checks for accidental changes. It does not authenticate the author.
