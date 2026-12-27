import test from 'node:test'
import assert from 'node:assert/strict'
import { approveImageRecipients, approveVisionRoute, routeImages, supportsImages } from '../vision.js'

const vision = { id: 'eyes', provider: 'abc', model: 'image-v1' }
const info = { provider: 'abc', id: 'image-v1', inputModalities: ['text', 'image'] }
const llm = { resolveModelInfo: async () => info }
const source = { attachmentId: 'img1', mediaType: 'image/png', bytes: 301, width: 120, height: 60 }

test('only a declared image modality on the exact configured route is accepted', async () => {
  assert.equal(supportsImages({ name: 'vision' }), false)
  for (const unexpected of [{ id: 'other' }, { provider: 'other' }, { inputModalities: ['text'] }]) {
    await assert.rejects(approveVisionRoute({ resolveModelInfo: async () => ({ ...info, ...unexpected }) }, vision))
  }
  assert.deepEqual(await approveVisionRoute(llm, vision), { memberId: 'eyes', provider: 'abc', model: 'image-v1' })
})

test('follow-ups reuse the same attachment and other members get no image', async () => {
  const approved = await approveVisionRoute(llm, vision)
  assert.equal(routeImages([source], vision, approved)[0].attachment, source)
  assert.equal(routeImages([source], vision, approved)[0].attachment, source)
  assert.deepEqual(routeImages([source], { ...vision, id: 'reviewer' }, approved), [])
  assert.deepEqual(routeImages([source], vision, null), [])
  assert.throws(() => routeImages([source], { ...vision, provider: 'other' }, approved))
  assert.throws(() => routeImages([source], { ...vision, model: 'other' }, approved))
})

test('native command images stay bound to the route displayed at paste time', async () => {
  const preview = [{ memberId: 'eyes', provider: 'abc', model: 'image-v1' }]
  const review = { ...vision, id: 'review' }
  const accepted = await approveImageRecipients(llm, [vision, review], preview)
  assert.deepEqual(routeImages([source], review, accepted), [])
  assert.equal(routeImages([source], vision, accepted)[0].attachment, source)
  await assert.rejects(approveImageRecipients(llm, [{ ...vision, provider: 'alternate' }], preview))
  await assert.rejects(approveImageRecipients(llm, [vision], []))
})
