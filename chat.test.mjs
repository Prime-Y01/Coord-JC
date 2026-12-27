import assert from 'node:assert/strict'
import test from 'node:test'
import {installChat} from './chat.js'
import {JointEngine} from './engine.js'

function setup(includeCurrent,execute) {
  const logs=[], handlers=new Map(), events=new Map(), runs=[]
  const model={provider:'p',model:'main'}
  const agent={id:'sid',model:{current:()=>model},session:{header:{id:'sid'},
    deriveMessages:()=>logs.filter(e=>e.type==='user/message').map(e=>e.data),
    append:(type,data)=>logs.push({type,data})}}
  const ctx={on:(name,fn)=>events.set(name,fn), agents:{get:()=>agent},commands:{
    register:def=>handlers.set(def.name,def.handler),
    execute:async(agent,line)=>{const [name,arg]=line.split(' ');const result=await handlers.get(name.slice(1))({agent,rawInput:arg});logs.push({type:'command/done',data:result})}},
    llm:{resolveModelInfo:async(provider,id)=>({provider,id,inputModalities:['text','image']})}}
  let host
  const engine=new JointEngine({execute:async run=>{runs.push(run);return execute?execute(run):{text:`Reply from ${run.member.model}`}},onEvent:(sid,e)=>host?.onEvent(sid,e)})
  host=installChat(ctx,engine)
  engine.configure('sid',{members:[{id:'peer',name:'Peer',provider:'q',model:'peer'}],includeCurrent,chatEnabled:true,defaultVisionRoute:{provider:'q',model:'peer'}})
  return {agent,model,host,engine,runs,logs,events,pre:events.get('agent/pre-step')}
}
const user = (id,text)=>({id,role:'user',source:{kind:'user',rpcId:id},content:[{type:'text',text}]})
for (const included of [true,false]) test(`ordinary chat uses configured members with includeCurrent=${included}`,async()=>{
  const {pre,agent,model,logs,runs,engine}=setup(included)
  const previous=user('prev','Earlier question')
  agent.session.append('user/message',previous)
  const input=user('m1','My question')
  const payload={agent,modelSelection:model,messages:[input],signal:new AbortController().signal}
  const next=async()=>({kind:'enter',messages:[input]})
  assert.deepEqual(await pre(payload,next),included?await next():{kind:'reject'})
  await pre(payload,next)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(logs.filter(e=>e.type==='user/message'&&e.data.id==='m1').length,included?0:1)
  assert.equal(engine.snapshot('sid').tasks.length,1)
  assert.deepEqual(runs.map(r=>r.member.model),['peer'])
  assert.equal(runs.find(r=>r.member.model==='peer').conversationContext,'')
  const receipts=logs.filter(e=>e.type==='command/done').map(e=>JSON.parse(e.data.text))
  assert.equal(receipts.length,1)
  assert.equal(receipts[0].format,'joint-replies/1')
  assert.deepEqual(receipts[0].replies.map(r=>r.text).sort(),runs.map(r=>`Reply from ${r.member.model}`).sort())
})
test('admitted image goes only to the previewed reader, injected automation passes through',async()=>{
  const {host,agent,model,pre,runs}=setup(false)
  const signal=new AbortController().signal
  const machine={role:'user',id:'s',source:{kind:'schedule'},content:[{type:'text',text:'run'}]}
  const decision={kind:'enter',messages:[machine]}
  assert.equal(await pre({agent,modelSelection:model,messages:[machine],signal},()=>decision),decision)
  await host.submitAdmitted(agent,{text:'Read',blocks:[{type:'image',attachment:{attachmentId:'img'}}],requestId:'a',signal,preview:{routes:[{provider:'q',model:'peer'}]}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(runs[0].attachments[0].attachment.attachmentId,'img')
})

test('busy member keeps native turn open and queued follow-up wakes the native driver',async()=>{
  let release,wakes=0,settled=false
  const {agent,model,events,pre}=setup(false,()=>new Promise(resolve=>{release=()=>resolve({text:'finished'})}))
  agent.inbox={nextTurn:[],nextStep:[]}
  agent.wake=()=>{wakes++}
  const first=user('first','first task'), second=user('second','follow-up')
  const operation=pre({agent,modelSelection:model,messages:[first],signal:new AbortController().signal},async()=>({kind:'enter',messages:[first]})).then(()=>{settled=true})
  await new Promise(r=>setImmediate(r))
  agent.inbox.nextTurn.push(second)
  events.get('agent/inbox/inserted')({agent,message:second})
  assert.equal(settled,false)
  release();await operation
  events.get('agent/status')({agent,status:'idle'})
  await new Promise(r=>setImmediate(r))
  assert.equal(wakes,1)
  assert.equal(agent.inbox.nextTurn[0],second)
})

test('steering releases a busy turn to admit a correction; its new run sees prior instructions',async()=>{
  const releases=[]
  const {agent,model,events,pre,engine,runs}=setup(false,()=>new Promise(resolve=>releases.push(()=>resolve({text:'finished'}))))
  agent.inbox={nextTurn:[],nextStep:[]}
  const first=user('first','Change the app'),second=user('second','Just change the header')
  const submit=msg=>pre({agent,modelSelection:model,messages:[msg],signal:new AbortController().signal},async()=>({kind:'enter',messages:[msg]}))
  const firstTurn=submit(first)
  await new Promise(r=>setImmediate(r))
  agent.inbox.nextStep.push(second);events.get('agent/inbox/inserted')({agent,message:second})
  await firstTurn
  agent.inbox.nextStep=[]
  const correction=submit(second)
  await new Promise(r=>setImmediate(r))
  const tasks=engine.snapshot('sid').tasks
  assert.equal(tasks.length,2);assert.equal(tasks[0].supersededBy,'second')
  assert.equal(runs[0].signal.aborted,true)
  assert.ok(runs[1].history.some(row=>row.text==='Change the app'))
  releases.forEach(release=>release());await correction
})
