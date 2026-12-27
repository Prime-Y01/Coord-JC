import test from 'node:test';
import assert from 'node:assert/strict';
import { createExecutor, reportedUsage } from './runtime.js';

test('provider accounting preserves zero components and marks synthetic pi-ai zero tuple unknown',()=>{
  const usage=(inputTokens,outputTokens,totalTokens)=>({type:'chunk',chunk:{type:'usage',usage:{inputTokens,outputTokens,totalTokens}}});
  const http400={type:'chunk',chunk:{type:'finish',reason:{kind:'error',failure:{status:400}}}};
  assert.deepEqual(reportedUsage({stream:[usage(0,0,0),http400]}),{input:null,output:null});
  assert.deepEqual(reportedUsage({stream:[usage(12,0,12)],usage:{inputTokens:0,outputTokens:0,totalTokens:0}}),{input:12,output:0});
  assert.deepEqual(reportedUsage({stream:[usage(0,3,3)]}),{input:0,output:3});
  assert.deepEqual(reportedUsage({stream:[usage(0,0,undefined)]}),{input:0,output:0});
});

function fixture() {
  const hooks = new Map();
  const reports = [], calls = [], requests = [], messages = [], disposed = [];
  const childTools = new Map();
  const noop = () => () => {};
  const ctx = {
    on: (kind, cb) => hooks.set(kind, cb), get:()=>undefined,
    llm: {isModelInCatalog: async()=>true, resolveModelInfo: async()=>({inputModalities:['text','image']})},
    agents:{get:()=>({id:'parent'})},
    subagents:{getProvider:()=>({continuable:true,inheritsParentContext:false,capabilities:{agentOptions:true}}),resolveMaxDepth:()=>1,
      async startActivation(spec) {
        requests.push(spec);
        const agent = {id:spec.childId,ctx:{tools:{register:tool=>{childTools.set(tool.name,tool);return ()=>childTools.delete(tool.name)},restrict:noop,guard:noop}}};
        hooks.get('agent/created')({agent});
        const tell = (type,data) => hooks.get('session/event')(agent,{type,data,seq:1});
        tell('assistant/attempt',{stream:[{type:'chunk',chunk:{type:'usage',usage:{inputTokens:4,outputTokens:1}}}]});
        tell('assistant/message',{message:{content:[{type:'reasoning',text:'hidden'},{type:'text',text:'visible'}]},stream:[]});
        const text = await childTools.get('joint_ask').execute({to:'b',text:'error code?'},{signal:spec.signal});
        return {result:Promise.resolve({stopReason:'completed',output:[{type:'text',text}]}),dispose:async()=>{disposed.push(spec.childId)}};
      }},
  };
  const run = {sessionId:'parent',taskId:'task',reason:'task',events:[{type:'task',text:'original task'}],member:{name:'A',id:'a',provider:'p',model:'m'},members:[],task:'assigned task',prompt:'current request',attachments:[],signal:new AbortController().signal,tools:{ask:(to,text)=>{messages.push({to,text});return 'E-123'},usage:u=>reports.push(u),record:e=>calls.push(e)}};
  return {run, ctx, reports, calls, requests, messages, childTools, disposed, exec:createExecutor(ctx)};
}

test('native activation retains assigned route, scoped tool reply and actual attempt usage',async()=>{
  const f=fixture();
  f.run.attachments=[{type:'image',attachment:{attachmentId:'img1'}}];
  assert.deepEqual(await f.exec(f.run),{text:'E-123'});
  assert.equal(f.requests[0].agentOptions.provider,'p');
  assert.equal(f.requests[0].agentOptions.model,'m');
  assert.equal(f.requests[0].delivery,'caller');
  assert.equal(f.requests[0].prompt[1].attachment.attachmentId,'img1');
  assert.match(f.requests[0].prompt[0].text,/original task/);
  assert.deepEqual(f.messages,[{to:'b',text:'error code?'}]);
  assert.deepEqual(f.reports,[{input:4,output:1},{input:null,output:null}]);
  assert.equal(f.calls.at(-1).text,'visible');
  assert.ok(!JSON.stringify(f.calls).includes('hidden'));
  assert.equal(f.childTools.size,0);
  assert.deepEqual(f.disposed,[f.requests[0].childId]);
});
test('abort and finally share disposal of the exact activation',async()=>{
  const f=fixture(); const controller=new AbortController(); f.run.signal=controller.signal;
  let release, disposals=0;
  const result=new Promise(resolve=>{release=resolve});
  f.ctx.subagents.startActivation=async()=>{
    setImmediate(()=>controller.abort());
    return {result,async dispose(){disposals++;release({stopReason:'aborted',output:[]})}};
  };
  await assert.rejects(f.exec(f.run),{name:'AbortError'});
  assert.equal(disposals,1);
});
test('reject image when exact current route lacks modality before starting child',async()=>{
  const f=fixture(); f.run.attachments=[{type:'image',attachment:{attachmentId:'img1'}}];
  f.ctx.llm.resolveModelInfo=async()=>({inputModalities:['text']});
  await assert.rejects(f.exec(f.run),/不支持图片/);
  assert.equal(f.requests.length,0);
});
