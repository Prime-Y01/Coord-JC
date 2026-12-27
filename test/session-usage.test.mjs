import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeSessionUsage, readSessionUsage } from '../session-usage.js'

test('main attempts, fork boundary, exact models and child usage survive repeated snapshots', async () => {
  const route = {provider:'host',model:'m'}
  const calls = [
    ['request/header', {header:{config:route}}],
    ['assistant/message',{usage:{inputTokens:800,outputTokens:300}}],
    ['assistant/attempt',{stream:[{type:'chunk',chunk:{type:'usage',usage:{inputTokens:7}}}]}],
    ['assistant/message',{message:{source:route},usage:{inputTokens:0,outputTokens:4}}],
    ['assistant/message',{usage:{inputTokens:1234}}, {op:'replace'}],
  ].map(([type,data,surfaceOp],seq)=>({type,data,seq,surfaceOp,time:seq}))
  const reads=[]
  const session={header:{id:'sid'},inheritedEventCount:2,get seq(){return calls.length},readEvents:async(start,end)=>{reads.push([start,end]);return calls.slice(start,end)}}
  const snapshot={sessionId:'sid',events:[{type:'usage',provider:'host',model:'m',input:12,output:3,time:new Date(6).toISOString()}],usage:{byMember:{}}}
  const [merged, concurrent]=await Promise.all([mergeSessionUsage(snapshot,session),mergeSessionUsage(snapshot,session)])
  assert.deepEqual(merged,concurrent)
  assert.deepEqual(merged.usage.total,{calls:3,input:19,output:7,missingInput:0,missingOutput:1})
  assert.equal(merged.usage.byModel.length,1)
  assert.equal(merged.usage.primary.calls,2)
  assert.deepEqual(await mergeSessionUsage(merged,session),merged)
  calls.push({type:'request/context',data:{provider:'host',model:'m2'},seq:5,time:7}, {type:'assistant/attempt',data:{usage:{inputTokens:0,outputTokens:0,totalTokens:0}},seq:6,time:8})
  const changed=await mergeSessionUsage(merged,session)
  assert.equal(changed.usage.byModel[1].model,'m2')
  assert.equal(changed.usage.byModel[1].input,null)
  assert.equal(changed.usage.total.calls,4)
  assert.deepEqual(reads,[[0,5],[5,7]])
  await assert.rejects(()=>mergeSessionUsage({...snapshot,sessionId:'other'},session))
})

test('an unavailable main log leaves member totals and carries an explicit availability flag', async () => {
  const snapshot={sessionId:'missing',events:[],usage:{}}
  const result=await readSessionUsage({agents:{get:()=>undefined},get:()=>({open:async()=>{throw Error()}})},snapshot)
  assert.equal(result.usage.primaryAvailable,false)
  assert.equal(result.usage.primary.input,null)
})
