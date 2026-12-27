import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {apply,catalog} from '../index.js'

const llm = {
  listProviders:()=>[{id:'text'},{id:'image'}],
  listModels:async provider=>[{id:'model',inputModalities:provider==='image'?['text','image']:['text']}],
  isModelInCatalog:async(p,m)=>['text','image'].includes(p) && m==='model',
  resolveModelInfo:async(provider,id)=>({provider,id,inputModalities:provider==='image'?['image']:['text']})
}
test('model catalog keeps modality attached to the exact provider route',async()=>{
  assert.deepEqual((await catalog(llm)).map(x=>[x.provider,x.vision]),[['text',false],['image',true]])
})

test('session command binds the previewed image route before creating a task',async t=>{
  const dir = mkdtempSync(path.join(os.tmpdir(),'joint-host-'))
  const previous = process.env.DSH_PROFILE_DIR
  process.env.DSH_PROFILE_DIR = dir
  const cleanup = [], routes = new Map(), agent={id:'test-session'}
  let command
  const ctx={llm,agents:{get:id=>id===agent.id?agent:undefined},on:()=>()=>{},inject:()=>()=>{},
    effect:fn=>{const done=fn(); if(typeof done==='function')cleanup.push(done);return done},
    tools:{register:()=>()=>{}},commands:{register:def=>{if(def.name==='joint')command=def}},webServer:{register(def){
      if(routes.has(def.path)) throw Error('duplicate exact route')
      routes.set(def.path,def)
      return ()=>routes.delete(def.path)
    }}}
  t.after(()=>{ for(const done of cleanup.reverse())done(); if(previous===undefined)delete process.env.DSH_PROFILE_DIR;else process.env.DSH_PROFILE_DIR=previous;rmSync(dir,{recursive:true,force:true}) })
  apply(ctx)
  const invoke=(data,attachments=[])=>command.handler({agent,rawInput:JSON.stringify(data),attachments,signal:new AbortController().signal})
  const members=[{id:'reader',provider:'image',model:'model'}]
  assert.equal((await invoke({action:'configure',members})).kind,'success')
  const attachment={type:'image',attachment:{attachmentId:'one',mediaType:'image/png',width:8,height:8,bytes:80}}
  assert.equal((await invoke({action:'start',prompt:'read',visionMemberId:'reader',visionProvider:'text',visionModel:'model'},[attachment])).kind,'error')
  assert.equal(JSON.parse((await invoke({action:'snapshot'})).text).tasks.length,0)
  const endpoint=routes.get('/api/joint-work/v1/snapshot')
  assert.equal(endpoint.auth,'required')
  const request=new Request('http://localhost/api/joint-work/v1/snapshot?sessionId=test-session')
  assert.equal((await endpoint.resource(request,{principal:{kind:'guest'}})).status,403)
  assert.equal((await endpoint.resource(request,{principal:{kind:'owner'}})).status,200)
  for(const done of cleanup.splice(0).reverse()) done()
  assert.equal(routes.size,0)
  apply(ctx)
  assert.equal(routes.size,3)
})
