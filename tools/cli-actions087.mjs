// Action-specific fields, shared by CLI admission/help-oriented inspection.
// Output/session/measurement fields are handled by the existing global contract.
const actions={
 provider:{describe:['method']},
 capture:{archive:['max-bytes'],dom:['max-bytes','mode'],pdf:['max-bytes','chunk-bytes']},
 session:{inspect:['max-items'],unlock:['request-file']},
 profile:{analyze:['path','max-input-bytes','request-file']},
 'source-map':{lookup:['request-file']},styles:{compare:['request-file']},benchmark:{compare:['request-file']},network:{compare:['request-file']},
 'dom-watch':{open:['handle','request-file'],read:['handle','request-file'],close:['handle']},
 trace:{open:['handle','request-file','ack-cost'],read:['handle','after','max-items','ack-cost'],close:['handle'],explain:['path','request-file']},
 scope:{open:['handle','request-file'],read:['handle','max-groups','max-bytes'],details:['handle','max-items','ack-cost'],close:['handle']},
 artifact:{write:['request-file'],query:['path','max-bytes','request-file','full','max-output-chars'],diff:['before','after','max-bytes','key','include-moves','full','max-output-chars']},
 file:{inspect:['path','request-file']},manifest:{parse:['path','url','format']},ocr:{handoff:['request-file']},
 recipe:{validate:['request-file'],draft:['registry','request-file'],activate:['registry','request-file'],
  status:['registry','id'],'lock-status':['registry','id'],'unlock':['registry','id','request-file'],run:['registry','id','output']},
 native:{describe:[],call:['request-file','ack-impact']},cdp:{call:['request-file','ack-warnings']},
 watch:{open:['handle','events','request-file'],native:['handle','request-file'],read:['handle'],ack:['handle','ack-cursor','ack-page-id'],close:['handle']},
 download:{prepare:['handle','url'],start:['handle','url','operation'],status:['handle','max-batches'],wait:['handle','timeout-ms','max-batches'],close:['handle']},
 diagnostics:{open:['handle','sources'],read:['handle','mode'],ack:['handle','ack-cursor','ack-page-id'],close:['handle']},
 observed:{open:['handle','url','method'],read:['handle','after','max-items','ack-file'],export:['handle','response-id','max-bytes','ack-cost'],close:['handle']},
 realtime:{open:['handle'],read:['handle','after','max-items','mode'],close:['handle']},
 asset:{acquire:['request-file'],collect:['request-file'],manifest:['request-file'],inspect:['request-file'],derive:['request-file'],mp4:['request-file'],evidence:['request-file']},
 numeric:{compare:['request-file'],'virtual-windows':['request-file']}
};
export const cliActions087=Object.freeze(Object.fromEntries(Object.entries(actions).map(([name,rows])=>[name,Object.freeze(Object.fromEntries(Object.entries(rows).map(([action,fields])=>[action,Object.freeze(fields)])))])));
