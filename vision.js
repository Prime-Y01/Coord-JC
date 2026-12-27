/** The owning DSH adapter resolves modalities for its configured provider route. */
export function supportsImages(info) {
  return Array.isArray(info?.inputModalities) && info.inputModalities.includes('image')
}

/** Bind the original task images to the specific member and route selected by the user. */
export async function approveVisionRoute(llm, member, signal) {
  const { id: memberId, provider, model } = member ?? {}
  if (![memberId, provider, model].every(value => typeof value === 'string' && value.trim())) {
    throw new Error('请先选择看图成员、服务商和型号。')
  }
  const info = await llm.resolveModelInfo(provider, model, signal)
  if (info.provider !== provider || info.id !== model || !supportsImages(info)) {
    throw new Error(`当前接口未声明 ${provider}/${model} 支持图片。请重新选择看图成员。`)
  }
  return { memberId, provider, model }
}

/** Revalidate exactly the image recipients shown on this submission, against current roster entries. */
export async function approveImageRecipients(llm, members, expectedRoutes, signal) {
  if (!Array.isArray(expectedRoutes) || !expectedRoutes.length) throw new Error('请选择本轮图片接收方。')
  const seen = new Set()
  const recipients = expectedRoutes.map(route => {
    const member = members.find(candidate => candidate.id === route?.memberId)
    if (!member || member.model !== route.model || member.provider !== route.provider) {
      throw new Error('图片接收方已改变，请重新核对此次发送的服务商与型号。')
    }
    if (seen.has(member.id)) throw new Error('本轮图片接收方重复。')
    seen.add(member.id)
    return member
  })
  return Promise.all(recipients.map(member => approveVisionRoute(llm, member, signal)))
}

/** refs come from this task's admitted CommandInvocation.attachments, never from model text. */
export function routeImages(refs, member, approvedRoute) {
  if (Array.isArray(approvedRoute)) approvedRoute = approvedRoute.find(route => route.memberId === member?.id)
  if (!approvedRoute || member?.id !== approvedRoute.memberId) return []
  if (member.provider !== approvedRoute.provider || member.model !== approvedRoute.model) {
    throw new Error('看图成员的服务商或型号已更改。请确认新的图片接收方后重新发送。')
  }
  return refs.map(attachment => ({ type: 'image', attachment }))
}
