import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {JointEngine} from './engine.js';
const members=['code','vision'].map(id=>({id,provider:'provider',model:id}));
const sid='session';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('only an explicit chat setting changes native prompt handling',()=>{
  const engine=new JointEngine({execute:async()=>''});
  assert.equal(engine.snapshot(sid).chatEnabled,false);
  assert.equal(engine.configure(sid,{members}).chatEnabled,false);
  assert.equal(engine.configure(sid,{chatEnabled:true}).chatEnabled,true);
  assert.equal(engine.configure(sid,{nextVisionRoute:null}).chatEnabled,true);
  assert.equal(engine.configure(sid,{chatEnabled:false}).chatEnabled,false);
  assert.equal(engine.configure(sid,{nextVisionRoute:{provider:'p',model:'m'}}).chatEnabled,false);
});
function deferred(){let resolve; const promise=new Promise(r=>{resolve=r});return {resolve,promise};}

test('parallel work, peer question on original image, partial usage and durable conclusions', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'joint-engine-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const reply=deferred(),seen=[];
  const engine=new JointEngine({dir,execute:async ctx=>{
    seen.push(ctx);
    if (ctx.member.id==='code') return {text:await ctx.tools.ask('vision','错误码？'),usage:{input:11}};
    if (ctx.reason==='question') {await reply.promise;ctx.tools.usage({input:3,output:0});return {text:'E71'};}
    return {text:'截图已核对',usage:{input:5,output:2}};
  }});
  engine.configure(sid,{members});
  const attachment={attachmentId:'screenshot',mimeType:'image/png'};
  engine.start(sid,{prompt:'排查报错',visionMemberId:'vision',attachments:[attachment]});
  await tick();
  assert.equal(engine.snapshot(sid).members[0].status,'waiting');
  assert.deepEqual(engine.snapshot(sid).members[0].waitingFor,['vision']);
  assert.deepEqual(seen.map(c=>[c.member.id,c.reason,c.attachments]),[['code','task',[]],['vision','task',[{type:'image',attachment}]],['vision','question',[{type:'image',attachment}]]]);
  reply.resolve();await tick();
  const state=engine.snapshot(sid),q=state.events.find(e=>e.type==='question');
  assert.equal(state.events.find(e=>e.type==='reply').ref,q.ref);
  assert.equal(state.events.find(e=>e.type==='completed'&&e.from==='code').text,'E71');
  assert.deepEqual(state.usage.total,{calls:3,input:19,output:2,missingInput:0,missingOutput:1});
  assert.deepEqual(state.members.map(m=>m.status),['completed','completed']);
  assert.deepEqual(new JointEngine({dir,execute:()=>{}}).snapshot(sid),state);
});

test('temporary reviewer, early cross-session reply, summary and removal history',async()=>{
  let engine; const contexts=[];
  engine=new JointEngine({execute:async ctx=>{
    contexts.push(ctx);
    if(ctx.reason==='join') return {text:await ctx.tools.externalAsk('art','素材？')};
    return {text:'ok'};
  },externalAsk:async()=>{engine.externalReply(sid,{ref:'board-1',from:'art',replyId:'r1',text:'齐全'});return {id:'board-1'};}});
  engine.configure(sid,{members});engine.start(sid,{prompt:'检查'});await tick();
  engine.join(sid,{member:{id:'review',provider:'provider',model:'review'},task:'复核'});await tick();
  const state=engine.snapshot(sid);
  assert.equal(state.members.at(-1).exited,true);
  assert.equal(state.events.at(-1).text,'齐全');
  assert.ok(engine.externalReply(sid,{ref:'board-1',from:'art',replyId:'r1',text:'重复'}));
  engine.configure(sid,{members:[members[1]]});
  engine.summary(sid,{memberId:'code'});await tick();
  assert.ok(contexts.at(-1).events.some(e=>e.from==='review'&&e.type==='completed'&&e.text==='齐全'));
  assert.throws(()=>engine.configure(sid,{members:[{...members[0],provider:'different'}]}),/绑定/);
});

test('joint sends once, separate sends once per member, cancellation stops only one',async()=>{
  const sends=[],received=[];
  const engine=new JointEngine({execute:async ctx=>{received.push(ctx);return {text:'ready'};},externalAsk:async req=>{sends.push(req);return {id:'board-'+sends.length};}});
  engine.configure(sid,{members});engine.start(sid,{prompt:'并行'});await tick();
  engine.board(sid,{to:'another',text:'Q'});await tick();
  assert.equal(sends.length,1);assert.equal(sends[0].memberIds.length,2);
  assert.deepEqual(engine.snapshot(sid).members.map(m=>m.status),['waiting','waiting']);
  engine.stop(sid,'code');engine.externalReply(sid,{ref:'board-1',from:'another',text:'A'});await tick();
  assert.deepEqual(engine.snapshot(sid).members.map(m=>m.status),['stopped','completed']);
  assert.deepEqual(received.filter(c=>c.reason==='external-reply').map(c=>c.member.id),['vision']);
  engine.board(sid,{to:'another',text:'Q2',mode:'separate'});await tick();
  assert.deepEqual(sends.slice(1).map(x=>x.memberIds),[['code'],['vision']]);
  engine.dispose();
});

test('reuses a completed board request after reload and retains every verified answer once',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'joint-receipt-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let posts=0;
  const continued=[];
  const answers=['first','second'].map((text,i)=>({id:`r${i}`,ref:'request',from:'another',text}));
  const options={dir,execute:async ctx=>{if(ctx.reason==='external-reply') continued.push(ctx.prompt);return 'ok';},
    externalAsk:async()=>{posts++;return {id:'request',key:'dedup',toId:'another',ownerId:sid,answers};}};
  let engine=new JointEngine(options);
  engine.configure(sid,{members});engine.start(sid,{prompt:'test'});await tick();
  const request={to:'another',text:'Q'};
  engine.board(sid,request);await tick();
  assert.equal(engine.boardReceipts(sid).length,1);
  assert.deepEqual(engine.boardReceipts(sid)[0].answers,answers);
  engine=new JointEngine(options);
  engine.board(sid,request);await tick();
  assert.equal(posts,1);
  assert.deepEqual(continued.slice(-2),['second','second']);
  assert.equal(engine.snapshot(sid).events.filter(e=>e.type==='external-reply').length,2);
  assert.equal(engine.snapshot(sid).events.filter(e=>e.type==='external-reused').length,1);
});

test('native chat dispatch handles mixed routes, active joins and source-message replay',async()=>{
  const held=deferred(),seen=[];
  const engine=new JointEngine({execute:async run=>{
    seen.push(run);
    if(run.reason==='observation'){await held.promise;return 'Screenshot shows error Z19';}
    return 'ok';
  }});
  const image={attachmentId:'A'},visual={memberId:'vision',provider:'provider',model:'vision'};
  engine.configure(sid,{members,includeCurrent:true,nextVisionRoute:{provider:'provider',model:'vision'}});
  const options={prompt:'Please inspect',currentMember:{...members[0],id:'primary'},visionRoutes:[visual],visionMemberId:'vision',attachments:[image],sourceMessageId:'message',conversationContext:'private prior history'};
  const state=engine.startChat(sid,options);
  const task=state.tasks[0];
  assert.equal(task.primaryMemberId,'code');assert.equal(task.conversationContext,undefined);
  assert.equal(state.nextVisionRoute,null);
  await tick();
  engine.join(sid,{member:{id:'third',provider:'p3',model:'m3'},taskId:task.id,task:'Review'});await tick();
  assert.deepEqual(seen.map(r=>r.member.id),['vision','vision']);
  assert.deepEqual(engine.snapshot(sid).members.find(m=>m.id==='third').waitingFor,['vision']);
  held.resolve();await tick();
  for(const run of seen){
    assert.equal(run.attachments.length,run.member.id==='vision'?1:0);
    assert.equal(run.conversationContext,run.member.id==='code'?'private prior history':'');
    if(run.member.id!=='vision') assert.equal(run.observations[0].text,'Screenshot shows error Z19');
  }
  assert.equal(engine.startChat(sid,options).tasks.length,1);
  assert.equal(engine.snapshot(sid).events.filter(e=>e.type==='observation').length,1);
});

test('stopping the fallback fails pending readers without spending a text-model call',async()=>{
  const observed=deferred();
  const engine=new JointEngine({execute:async run=>{assert.equal(run.reason,'observation');await observed.promise;return 'late';}});
  engine.configure(sid,{members:[members[0]],includeCurrent:false});
  const options={prompt:'Look',currentMember:{id:'main',provider:'unused',model:'unused'},attachments:[{attachmentId:'img'}],fallbackMember:members[1],visionRoutes:[{memberId:'vision',provider:'provider',model:'vision'}]};
  engine.startChat(sid,options);await tick();engine.stop(sid,'vision');await tick();
  const state=engine.snapshot(sid);
  assert.deepEqual(state.members.map(m=>[m.id,m.status]),[['code','failed'],['vision','stopped']]);
  assert.equal(state.events.find(e=>e.type==='failed').elapsedMs>=0,true);
  assert.equal(state.usage.total.calls,0);observed.resolve();await tick();
});
