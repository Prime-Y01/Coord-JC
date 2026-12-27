import { reportedUsage } from './runtime.js'

// DSH stores one assistant/message or assistant/attempt for each settled driver call.
// Child agents have separate session logs. Their calls already enter the engine ledger.
const primaryReads = new WeakMap()
const emptyUsage = () => ({ calls: 0, input: null, output: null, missingInput: 0, missingOutput: 0 })
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null

function accumulate(total, call) {
  total.calls++
  for (const [key, missing] of [['input', 'missingInput'], ['output', 'missingOutput']]) {
    if (count(call[key]) === null) total[missing]++
    else total[key] = (total[key] ?? 0) + call[key]
  }
}

async function primaryCalls(session) {
  let fold = primaryReads.get(session)
  if (!fold) {
    fold = { offset: 0, calls: [], route: {}, pending: Promise.resolve() }
    primaryReads.set(session, fold)
  }
  const end = session.seq
  // Serialize overlapping refreshes of the same live session. Advance the
  // cursor only after a full immutable batch has been read successfully.
  const update = fold.pending.then(async () => {
    if (end <= fold.offset) return
    const events = await session.readEvents(fold.offset, end)
    appendPrimaryEvents(fold, events, session.inheritedEventCount)
    fold.offset = end
  })
  fold.pending = update.catch(() => {})
  await update
  return fold.calls
}

function appendPrimaryEvents(fold, events, inheritedEventCount) {
  for (const event of events) {
    const { data, type, seq } = event
    if (type === 'request/header') fold.route = data.header.config
    if (type === 'request/context') fold.route = data
    if (seq < inheritedEventCount || (type !== 'assistant/message' && type !== 'assistant/attempt')) continue
    if (event.surfaceOp && event.surfaceOp !== 'append') continue
    const route = data.message?.source ?? fold.route
    fold.calls.push({ type: 'usage', id: `primary:${seq}`, seq, time: new Date(event.time).toISOString(),
      from: '@session', origin: 'primary', provider: route.provider ?? null, model: route.model ?? null,
      turn: data.turn, step: data.step, ...reportedUsage(data) })
  }
}

export async function mergeSessionUsage(snapshot, session) {
  if (session && session.header.id !== snapshot.sessionId) throw new Error('会话用量来源不匹配')
  const events = snapshot.events.filter(event => event.origin !== 'primary')
  if (session) for (const call of await primaryCalls(session)) events.push(call)
  events.sort((a, b) => a.time.localeCompare(b.time))
  const total = emptyUsage(), primary = emptyUsage(), collaboration = emptyUsage(), models = new Map()
  for (const event of events) {
    if (event.type !== 'usage') continue
    accumulate(total, event)
    accumulate(event.origin === 'primary' ? primary : collaboration, event)
    const key = JSON.stringify([event.provider, event.model])
    if (!models.has(key)) models.set(key, { provider: event.provider, model: event.model, ...emptyUsage() })
    accumulate(models.get(key), event)
  }
  return { ...snapshot, events, usage: { ...snapshot.usage, total, primary, collaboration,
    primaryAvailable: !!session, byModel: [...models.values()] } }
}

export async function readSessionUsage(ctx, snapshot, signal) {
  let session = ctx.agents.get(snapshot.sessionId)?.session
  if (!session) {
    try { session = await ctx.get('sessionData')?.open(snapshot.sessionId, { mode: 'read', signal }) }
    catch { signal?.throwIfAborted() }
  }
  return mergeSessionUsage(snapshot, session)
}
