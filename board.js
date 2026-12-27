import { randomUUID } from 'node:crypto'

const isMain = header => header && header.origin !== 'subagent' && header.origin !== 'side' && !(header.delegationDepth > 0)

function verifiedId(result, kind) {
  if (result?.isError || typeof result?.value !== 'string') return undefined
  const ordinary = /^已发送 ([a-f0-9]{8})；已写入并校验（[^\n]*回读一致：是）/.exec(result.value)
  if (ordinary) return ordinary[1]
  const consult = /^咨询(请求|答复) ([a-f0-9]{8}) 已保存，/.exec(result.value)
  if (consult?.[1] === (kind === 'reply' ? '答复' : '请求')) return consult[2]
}

async function resolveTarget(ctx, to) {
  const directory = new Map()
  for (const agent of ctx.agents?.list?.() ?? []) {
    if (isMain(agent.session?.header)) directory.set(agent.session.id, ctx.sessionTitle?.get(agent.session)?.title)
  }
  for (const { header } of await ctx.sessionPersistence?.list?.() ?? []) {
    if (!isMain(header) || directory.has(header.id)) continue
    directory.set(header.id, ctx.sessionProjections?.getProjectionsFromCache?.(header, ['title'], { acceptLowerFormatVersion: true })?.values?.title)
  }
  if (directory.has(to)) return to
  const matches = [...directory].filter(([, title]) => title === to)
  if (matches.length !== 1) throw new Error('请指定一个可识别的主会话 ID 或唯一完整标题。')
  return matches[0][0]
}

/** One host instance for all sessions. Inputs come from the owning task engine. */
export function createBoard(ctx, { onReply, onError = (error) => console.error('[joint-work board]', error) }) {
  const byKey = new Map(), byId = new Map(), inFlight = new Map(), pendingPosts = new Map()
  let disposed = false
  function remember(request) {
    byKey.set(request.key, request)
    byId.set(request.id, request)
    return request
  }
  const off = ctx.on('tools/result', (exec, result) => {
    if (exec.name !== 'coord_post' || disposed) return
    const args = exec.arguments
    const id = verifiedId(result, args?.kind)
    if (!id) return
    const pending = pendingPosts.get(exec.callId)
    if (pending && exec.agent?.session?.id === pending.ownerId && args?.kind === 'ask') {
      remember({ ...pending, id })
      return
    }
    if (args?.kind !== 'reply' || typeof args.text !== 'string') return
    const req = byId.get(args.ref)
    if (!req || req.toId !== exec.agent?.session?.id || req.replies.includes(id)) return
    const finish = async () => {
      const dest = String(args.to ?? '').trim()
      if (dest !== req.ownerId && (await resolveTarget(ctx, dest)) !== req.ownerId) return
      if (disposed || req.replies.includes(id)) return
      const answer = { id, from: req.toId, ref: req.id, text: args.text }
      req.replies.push(id)
      req.answers.push(answer)
      await onReply(req, answer)
    }
    void finish().catch(onError)
  })

  async function ask(agent, options, signal = new AbortController().signal) {
    const { taskId, mode = 'joint', members } = options
    const ownerId = agent?.session?.id
    if (disposed || !ownerId || !isMain(agent.session.header)) throw new Error('协调板需要当前主会话。')
    if (!['joint', 'individual'].includes(mode) || !taskId || !Array.isArray(members) || !members.length) throw new Error('请指定任务、发问方式和参与成员。')
    if (members.some(m => !m?.id || !m.provider || !m.model)) throw new Error('成员缺少模型或服务商信息。')
    const to = String(options.to ?? '').trim(), text = String(options.text ?? '').trim()
    if (!text || !to || /[,\r\n]|^[*@#]/.test(to)) throw new Error('请填写问题及一个目标会话。')
    const toId = await resolveTarget(ctx, to)
    if (toId === ownerId) throw new Error('请选择另一个会话。')
    const unique = [...new Map(members.map(m => [m.id, m])).values()]
    const groups = mode === 'joint' ? [unique] : unique.map(m => [m])
    const sent = []
    for (const group of groups) {
      signal.throwIfAborted()
      const ids = group.map(m => m.id).sort()
      const key = JSON.stringify([ownerId, taskId, mode, ids, toId, text])
      if (byKey.has(key)) { sent.push(byKey.get(key)); continue }
      if (!inFlight.has(key)) {
        const request = { key, ownerId, taskId, mode, members: ids, toId, to, text, replies: [], answers: [] }
        const prompt = `【联合协作 · ${group.map(m => `${m.provider}/${m.model}`).join('、')}】\n${text}\n请用 coord_post(kind="reply", ref=本条消息编号, to="${ownerId}", text=答复) 回信。`
        if (prompt.length > 2000) throw new Error('提问超过协调板的 2000 字符限制。')
        const send = async () => {
          const callId = randomUUID()
          pendingPosts.set(callId, request)
          try {
            const batch = await ctx.tools.execute({ agent, signal, calls: [{ type: 'tool-call', id: callId, name: 'coord_post', arguments: JSON.stringify({ kind: 'ask', to: toId, text: prompt }) }] })
            const result = batch.results[0]?.result
            const id = verifiedId(result, 'ask')
            if (!id) throw new Error(result?.error?.message || '协调板未返回已校验的消息编号，请核对协调板收据。')
            return byKey.get(key) ?? remember({ ...request, id })
          } finally { pendingPosts.delete(callId) }
        }
        inFlight.set(key, send().finally(() => inFlight.delete(key)))
      }
      sent.push(await inFlight.get(key))
    }
    return sent
  }
  return {
    ask,
    restore(requests) {
      for (const req of requests) {
        if (req?.id && req.key && req.toId && req.ownerId && !byId.has(req.id)) remember({ ...req, replies: [...(req.replies ?? [])], answers: [...(req.answers ?? [])] })
      }
    },
    dispose() { disposed = true; off?.(); byKey.clear(); byId.clear(); pendingPosts.clear(); inFlight.clear() },
  }
}
