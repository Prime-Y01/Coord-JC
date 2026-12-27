import {createHash, randomUUID} from 'node:crypto'
import {approveVisionRoute,supportsImages} from './vision.js'

const directUser = message => message?.role === 'user' && message.source?.kind === 'user' && typeof message.source.rpcId === 'string' && (!message.source.principal || message.source.principal.kind === 'owner')
const plain = blocks => blocks.filter(block => block.type === 'text').map(block => block.text).join('\n')
const sameRoute = (a,b) => a && b && a.provider === b.provider && a.model === b.model
const key = (prefix, route) => `${prefix}-${createHash('sha256').update(JSON.stringify([route.provider,route.model])).digest('hex').slice(0,20)}`
const terminal = new Set(['completed','failed','stopped','observation'])

function priorContext(session, state, requestId) {
  const history = session.deriveMessages().filter(m => m.id !== requestId && (m.role === 'assistant' || directUser(m)))
    .slice(-35).map(m => `${m.role}: ${plain(m.content).slice(0,3000)}`)
  const results = state.events.filter(e => e.type === 'completed' && e.text).slice(-12)
    .map(e => `${e.from}: ${e.text.slice(0,1800)}`)
  return history.concat(results).join('\n').slice(-24000)
}

async function routing(ctx, state, selection, images, signal) {
  const roster = state.members.filter(m=>!m.temporary && !m.exited)
  const currentMember = roster.find(m => sameRoute(m,selection)) || {...selection,id:key('primary',selection),name:selection.model,role:'当前对话模型'}
  const includeCurrent = state.includeCurrent !== false
  const selected = roster.filter(m=>!sameRoute(m,selection))
  if (includeCurrent) selected.push(currentMember)
  const memberIds = selected.filter(m=>roster.some(r=>r.id===m.id)).map(m=>m.id)
  if (!selected.length) throw Error('请选择至少一个本轮协作模型')
  const options = {currentMember, includeCurrent, memberIds, visionRoutes:[]}
  if (!images.length) return options
  const metadata = await Promise.all(selected.map(m=>ctx.llm.resolveModelInfo(m.provider,m.model,signal)))
  for (const [i,m] of selected.entries()) {
    const info=metadata[i]
    if (info.provider!==m.provider || info.id!==m.model) throw Error('模型目录已更新，请重新确认图片接收方')
    if (supportsImages(info)) options.visionRoutes.push({memberId:m.id,provider:m.provider,model:m.model})
  }
  if (options.visionRoutes.length===selected.length) return options
  const route = state.nextVisionRoute ?? state.defaultVisionRoute
  if (!route) throw Error('请选择本轮纯文本模型使用的看图成员后重发')
  const reader = selected.find(m=>sameRoute(m,route)) || {...route,id:key('vision',route),name:route.model,role:'看图成员',temporary:true}
  const approved = await approveVisionRoute(ctx.llm,reader,signal)
  if (!options.visionRoutes.some(r=>r.memberId===reader.id)) options.visionRoutes.push(approved)
  options.fallbackRoute=route
  options.visionMemberId=reader.id
  if (!selected.some(m=>m.id===reader.id)) options.fallbackMember=reader
  return options
}

function previewFor(options) {
  const routes=options.visionRoutes.map(({provider,model})=>({provider,model}))
    .filter((route,i,all)=>all.findIndex(m=>sameRoute(m,route))===i)
  const fallback=options.fallbackRoute
  return {routes,fallback:fallback ? {provider:fallback.provider,model:fallback.model} : null}
}

export async function imagePreview(ctx,state,selection,signal) {
  return previewFor(await routing(ctx,state,selection,[true],signal))
}

/** Dispatch browser-authored input before the driver's first model call. */
export function installChat(ctx, engine) {
  const receipts = new Map()
  const pending = new Map()
  const activeTurns = new Map()
  const resumeQueue = new WeakSet()

  // Let the DSH driver own the queue, including edit, remove, steer and cancel.
  // An intercepted step must stay open until its workers settle. Returning reject
  // earlier closes the driver while the work it started is still running.
  function awaitTask(agent,taskId,signal) {
    if (!taskId || !engine.hasRuns(agent.id,taskId)) return Promise.resolve()
    return new Promise((resolve,reject)=>{
      const finish=()=>{
        signal.removeEventListener('abort',abort)
        activeTurns.delete(agent)
        resolve()
      }
      const abort=()=>{
        activeTurns.delete(agent)
        engine.stopTask(agent.id,taskId)
        reject(signal.reason || new Error('会话已停止'))
      }
      activeTurns.set(agent,{taskId,finish})
      signal.addEventListener('abort',abort,{once:true})
      if (signal.aborted) abort()
      else if (agent.inbox?.nextStep.some(directUser)) finish()
    })
  }
  ctx.on('agent/inbox/inserted',({agent,message})=>{
    if (directUser(message) && agent.inbox?.nextStep.some(m=>m.id===message.id)) activeTurns.get(agent)?.finish()
  },{global:true})
  ctx.on('agent/status',({agent,status})=>{
    if (status!=='idle' || !resumeQueue.delete(agent)) return
    // A rejected pre-step closes even when another next-turn prompt is queued.
    // Resume only the human work the user still has in the native queue.
    if ([...agent.inbox.nextTurn,...agent.inbox.nextStep].some(directUser)) queueMicrotask(()=>agent.wake())
  },{global:true})
  ctx.on('agent/turn-stopping',async({agent,signal})=>{
    const task=engine.activeChatTask(agent.id)
    if(task) await awaitTask(agent,task.id,signal)
  },{global:true})
  ctx.commands.register({name:'joint-result',description:'显示一条已核对的联合协作结果', recordInput:false,
    handler({agent,rawInput}) {
      const receipt=receipts.get(rawInput.trim())
      if (!receipt || receipt.agent!==agent) return {kind:'error',text:'未找到这条记录'}
      return {kind:receipt.kind,text:receipt.text}
    }})
  async function display(agent,text,kind='success') {
    const id=randomUUID()
    receipts.set(id,{agent,text,kind})
    try { await ctx.commands.execute(agent,`/joint-result ${id}`,[],new AbortController().signal) }
    finally { receipts.delete(id) }
  }
  function onEvent(sid,event) {
    if (!terminal.has(event.type)) return
    const agent=ctx.agents.get(sid)
    if (!agent) return
    const snap=engine.snapshot(sid)
    const task=snap.tasks.find(t=>t.id===event.taskId)
    if (!task || event.type==='observation') return // The observation run also emits a terminal result.
    if (!engine.hasRuns(sid,task.id) && activeTurns.get(agent)?.taskId===task.id) activeTurns.get(agent).finish()
    if (task.supersededBy) { pending.delete(task.id); return }
    const batch = pending.get(task.id) || []
    batch.push(event)
    pending.set(task.id,batch)
    if (snap.members.some(m=>m.taskId===task.id && ['running','waiting'].includes(m.status))) return
    pending.delete(task.id)
    const replies=batch.map(e=>{
      const member=task.roster.find(m=>m.id===e.from)
      const childId=snap.events.findLast(row=>row.runId===e.runId && row.childId)?.childId
      return {id:e.id,childId,memberId:e.from,model:member?.model||e.from,provider:member?.provider,role:member?.role,
        status:e.type,reason:e.reason,text:e.text||''}
    })
    return display(agent,JSON.stringify({format:'joint-replies/1',replies})).catch(error=>ctx.logger?.warn(`无法显示协作回执 ${event.id}: ${error.message}`))
  }
  async function submitAdmitted(agent,{text,blocks=[],requestId,signal,original,preview,nativePrimary=false,selection=agent.model.current()}) {
    if (!requestId) throw Error('缺少消息标识')
    const state=engine.snapshot(agent.id)
    if (!state.chatEnabled) throw Error('请先启用本会话的协作模型')
    if (state.tasks.some(t=>t.sourceMessageId===requestId)) return state
    if (blocks.some(b=>b.type!=='image' || !b.attachment?.attachmentId)) throw Error('协作对话当前支持文本和图片')
    const options=await routing(ctx,state,selection,blocks,signal)
    if (nativePrimary) {
      options.includeCurrent=false
      options.memberIds=options.memberIds.filter(id=>id!==options.currentMember.id)
      if (!options.memberIds.length) {
        engine.supersedeChat(agent.id,requestId)
        return state
      }
    }
    if (blocks.length && (!original || preview)) {
      const routeSet = routes => JSON.stringify([...new Set((routes || []).map(r=>JSON.stringify([r.provider,r.model])))].sort())
      const expected=previewFor(options)
      if (!preview || routeSet(preview.routes)!==routeSet(expected.routes) ||
        ((preview.fallback || expected.fallback) && !sameRoute(preview.fallback,expected.fallback))) {
        throw Error('图片接收方与发送前预览不匹配，请复核后重发')
      }
    }
    const message=original || {id:requestId,role:'user',source:{kind:'user',rpcId:requestId},content:[{type:'text',text},...blocks]}
    const conversationContext=options.includeCurrent ? priorContext(agent.session,state,message.id) : ''
    const history=[]
    for (const task of state.tasks.slice(-12)) {
      for (const member of task.roster || []) {
        history.push({memberId:member.id,role:'user',text:task.prompt.slice(0,1600)})
        const interim=state.events.findLast(e=>e.taskId===task.id && e.from===member.id && e.type==='output' && e.text)
        if (interim && !state.events.some(e=>e.type==='completed' && e.runId===interim.runId)) history.push({memberId:member.id,role:'assistant',text:`上一条消息的阶段输出：${interim.text.slice(0,1600)}`})
        for (const e of state.events.filter(e=>e.taskId===task.id && e.from===member.id && e.type==='completed').slice(-2)) {
          history.push({memberId:member.id,role:'assistant',text:e.text.slice(0,1600)})
        }
      }
    }
    signal?.throwIfAborted()
    const out=engine.startChat(agent.id,{...options,prompt:text || '请查看所附图片',sourceMessageId:requestId,
      attachments:blocks.map(b=>b.attachment),conversationContext,history})
    if (!nativePrimary && !agent.session.deriveMessages().some(m=>m.id===message.id)) agent.session.append('user/message',message,{surfaceOp:'append'})
    return out
  }
  ctx.on('agent/pre-step',async(payload,next)=>{
    const {agent,messages,signal,modelSelection}=payload
    const ordinary=messages.filter(directUser)
    if (!ordinary.length || agent.session.header.origin==='subagent' || !engine.snapshot(agent.id).chatEnabled) return next()
    const decision=await next()
    if (decision.kind!=='enter') return decision
    const nativePrimary=engine.snapshot(agent.id).includeCurrent && ordinary.every(m=>m.content.every(b=>b.type==='text'))
    for (const msg of ordinary) {
      if (!decision.messages.some(allowed=>allowed.id===msg.id)) continue
      try { await submitAdmitted(agent,{text:plain(msg.content),blocks:msg.content.filter(b=>b.type!=='text'),original:msg,requestId:msg.source.rpcId,signal,selection:modelSelection,nativePrimary}) }
      catch (error) {
        signal.throwIfAborted()
        if (!nativePrimary && !agent.session.deriveMessages().some(m=>m.id===msg.id)) agent.session.append('user/message',msg,{surfaceOp:'append'})
        await display(agent,error.message,'error')
      }
    }
    if (nativePrimary) return decision
    const task=engine.activeChatTask(agent.id)
    if(task) await awaitTask(agent,task.id,signal)
    resumeQueue.add(agent)
    // Injected context entering alongside a user message is logged, but cannot cause
    // a second provider call for this message. A separately scheduled turn stays native.
    for (const m of decision.messages) if (!directUser(m) && m.source.kind!=='runtime-context') agent.session.append('user/message',m,{surfaceOp:'append'})
    return {kind:'reject'}
  },{global:true})
  return {submitAdmitted,onEvent}
}
