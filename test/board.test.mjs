import test from 'node:test'
import assert from 'node:assert/strict'
import { createBoard } from '../board.js'

const member = id => ({ id, provider: 'provider', model: `model-${id}` })
const receipt = id => ({ isError: false, value: `已发送 ${id}；已写入并校验（log +10，回读一致：是）` })
function harness() {
  const agent = id => ({ session: { id, header: { id } } })
  const owner = agent('root'), peer = agent('remote'), other = agent('other')
  const requests = [], replies = []
  let listener
  const ctx = {
    on(event, fn) { assert.equal(event, 'tools/result'); listener = fn; return () => { listener = undefined } },
    sessionTitle: { get(session) { return { title: session.id === 'remote' ? '审查会话' : session.id } } },
    agents: { list() { return [owner, peer, other] } },
    tools: { async execute(input) {
      assert.equal(input.agent, owner)
      const call = input.calls[0], args = JSON.parse(call.arguments)
      requests.push(args)
      const result = receipt(requests.length.toString(16).padStart(8, '0'))
      listener({ agent: owner, name: call.name, callId: call.id, arguments: args }, result)
      return { results: [{ result }] }
    } },
  }
  const board = createBoard(ctx, { onReply(req, reply) { replies.push({ req, reply }) } })
  return { ctx, board, owner, peer, other, requests, replies, emit(agent, args, result) {
    listener?.({ name: 'coord_post', agent, arguments: args }, result)
  } }
}
const options = { taskId: 't1', mode: 'joint', members: [member('a'), member('b')], to: '审查会话', text: '请确认末行错误码。' }

test('共同请求并发重试只发一次，分别提问各有编号，查看请求保留模型来源', async () => {
  const h = harness()
  const [[a], [b]] = await Promise.all([h.board.ask(h.owner, options), h.board.ask(h.owner, { ...options, to: 'remote', members: [...options.members].reverse() })])
  assert.equal(a.id, b.id)
  assert.equal(h.requests.length, 1)
  assert.equal(h.requests[0].to, 'remote')
  assert.match(h.requests[0].text, /provider\/model-a、provider\/model-b/)
  const independent = await h.board.ask(h.owner, { ...options, mode: 'individual' })
  assert.equal(new Set(independent.map(r => r.id)).size, 2)
  assert.deepEqual(independent.map(r => r.members), [['a'], ['b']])
})

test('验证 ref、发送身份、单一收信人和回读结果，并丢弃重复或私发第三方的回信', async () => {
  const h = harness(), [req] = await h.board.ask(h.owner, options)
  const args = { kind: 'reply', ref: req.id, to: 'root', text: 'E230' }
  h.emit(h.peer, { ...args, ref: 'unknown' }, receipt('11111111'))
  h.emit(h.other, args, receipt('11111111'))
  h.emit(h.peer, { ...args, to: 'other' }, receipt('11111111'))
  h.emit(h.peer, args, { isError: true, value: '已发送 11111111' })
  h.emit(h.peer, args, receipt('22222222'))
  h.emit(h.peer, args, receipt('22222222'))
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(h.replies.map(r => r.reply), [{ id: '22222222', from: 'remote', ref: req.id, text: 'E230' }])
  h.board.dispose()
  const reloaded = createBoard(h.ctx, { onReply: assert.fail })
  reloaded.restore([JSON.parse(JSON.stringify(req))])
  const [cached] = await reloaded.ask(h.owner, options)
  assert.equal(cached.id, req.id)
  assert.equal(cached.answers[0].text, 'E230')
  assert.equal(h.requests.length, 1)
  h.emit(h.peer, args, receipt('22222222'))
  reloaded.dispose()
})

test('受限工具、子会话和同名目标都不能代发成功', async () => {
  const h = harness()
  await assert.rejects(h.board.ask({ session: { id: 'child', header: { origin: 'subagent' } } }, options), /主会话/)
  h.ctx.tools.execute = async () => ({ results: [{ result: { isError: true, error: { message: 'UNKNOWN_TOOL' } } }] })
  await assert.rejects(h.board.ask(h.owner, options), /UNKNOWN_TOOL/)
  h.ctx.sessionTitle.get = () => ({ title: '审查会话' })
  await assert.rejects(h.board.ask(h.owner, options), /唯一完整标题/)
})
