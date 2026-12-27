import path from 'node:path'
import os from 'node:os'
import {randomUUID} from 'node:crypto'
import { JointEngine } from './engine.js'
import { createExecutor } from './runtime.js'
import { createBoard } from './board.js'
import { approveVisionRoute } from './vision.js'
import { readSessionUsage } from './session-usage.js'
import { installChat, imagePreview } from './chat.js'

export const inject = ['agents','commands','tools','llm','webServer','subagents','sessionTitle','sessionPersistence','sessionProjections','workspaceChanges','sessionData']

export async function catalog(llm) {
  const providers = llm.listProviders()
  const groups = await Promise.allSettled(providers.map(async provider => {
    const models = await llm.listModels(provider.id)
    return models.map(m => ({provider:provider.id, model:m.id, name:m.name,
      vision:Array.isArray(m.inputModalities) && m.inputModalities.includes('image')}))
  }))
  if (groups.length && groups.every(group => group.status === 'rejected')) throw Error('读取模型目录失败')
  return groups.flatMap(group => group.status === 'fulfilled' ? group.value : [])
}

async function validateMember(llm, member) {
  if (!member || typeof member.id !== 'string' || !/^[\p{L}\p{N}._-]{1,100}$/u.test(member.id)) throw Error('成员 ID 无效')
  if (!await llm.isModelInCatalog(member.provider, member.model)) throw Error(`模型不在当前目录中：${member.provider}/${member.model}`)
}

async function validateVisionSelection(llm, route, signal) {
  if (route == null) return null
  const reader = {id:'image-reader', provider:route.provider, model:route.model}
  await validateMember(llm,reader)
  await approveVisionRoute(llm,reader,signal)
  return {provider:reader.provider,model:reader.model}
}

export function apply(ctx) {
  let engine,chat
  const board = createBoard(ctx, {onReply(request, reply) {
    engine.externalReply(request.ownerId, {ref:request.id, from:reply.from, text:reply.text, replyId:reply.id})
  }})
  const dataRoot = process.env.DSH_PROFILE_DIR || path.join(os.homedir(), '.dsh')
  engine = new JointEngine({dir:path.join(dataRoot, 'data', 'joint-work'), execute:createExecutor(ctx),
    onEvent(sid, event) {
      if (['completed','failed','stopped','observation'].includes(event.type) && engine.snapshot(sid).tasks.some(task=>task.id===event.taskId && task.chat)) {
        void chat.onEvent(sid,event)
        return
      }
      if (event.type !== 'completed' || !event.text) return
      const parent = ctx.agents.get(sid)
      parent?.inject({id:randomUUID(), role:'user', source:{kind:'joint-work'}, content:[{type:'text',
        text:`【协作成员 ${event.from} · 任务 ${event.taskId}】\n${event.text.slice(0,8000)}\n完整记录 ${event.id} 可在协作空间核对。`}]})
    },
    async externalAsk({sessionId, taskId, memberIds, from, to, text, signal}) {
      const owner = ctx.agents.get(sessionId)
      if (!owner) throw Error('主会话已关闭')
      const roster = engine.snapshot(sessionId).members
      const members = (memberIds || [from]).map(id => {
        const member = roster.find(m => m.id === id)
        if (!member) throw Error(`未知成员：${id}`)
        return member
      })
      const [request] = await board.ask(owner,{taskId, mode:'joint', members, to, text},signal)
      return request
    }})
  chat=installChat(ctx,engine)
  const restoreBoard = sid => board.restore(engine.boardReceipts?.(sid) ?? [])
  for (const agent of ctx.agents.list?.() ?? []) restoreBoard(agent.id)
  ctx.on('agent/created', ({agent}) => restoreBoard(agent.id))
  ctx.effect(() => () => { engine.dispose(); board.dispose?.() })

  async function snapshot(sid, signal) {
    const data=await readSessionUsage(ctx,engine.snapshot(sid),signal)
    if (!data.chatEnabled) return data
    const selection=ctx.agents.get(sid)?.model?.current()
    if (!selection) return {...data,imagePreview:{routes:[],error:'当前会话模型尚未加载'}}
    try { return {...data,currentRoute:selection,imagePreview:await imagePreview(ctx,data,selection,signal)} }
    catch (error) { return {...data,currentRoute:selection,imagePreview:{routes:[],error:error.message}} }
  }

  async function action(agent, args, blocks = [], signal) {
    const sid = agent.id
    if (blocks.length && args.action !== 'start') throw Error('图片仅可随新任务发送')
    switch (args.action) {
      case 'models': return catalog(ctx.llm)
      case 'snapshot': return snapshot(sid,signal)
      case 'configure': {
        if (!Array.isArray(args.members)) throw Error('请选择成员')
        await Promise.all(args.members.map(m => validateMember(ctx.llm,m)))
        const options={members:args.members,defaultVision:args.defaultVision}
        if (Object.hasOwn(args,'chatEnabled')) {
          if (typeof args.chatEnabled!=='boolean' || typeof args.includeCurrent!=='boolean') throw Error('请确认参与本轮对话的模型')
          if (args.chatEnabled && !args.includeCurrent && !args.members.length) throw Error('请选择至少一位工作模型')
          options.chatEnabled=args.chatEnabled
          options.includeCurrent=args.includeCurrent
          options.defaultVisionRoute=await validateVisionSelection(ctx.llm,args.defaultVisionRoute,signal)
        }
        return engine.configure(sid,options)
      }
      case 'nextVision': return engine.configure(sid,{nextVisionRoute:await validateVisionSelection(ctx.llm,args.route,signal)})
      case 'start': {
        if (blocks.some(b => b.type !== 'image')) throw Error('协作任务仅支持图片附件')
        if (blocks.length) {
          const member = engine.snapshot(sid).members.find(m => m.id === args.visionMemberId)
          if (!member || member.provider !== args.visionProvider || member.model !== args.visionModel) throw Error('图片接收模型已改变，请核对后发送')
          if (args.memberIds && !args.memberIds.includes(member.id)) throw Error('看图成员未加入本轮')
          await approveVisionRoute(ctx.llm,member,signal)
          const current = engine.snapshot(sid).members.find(m => m.id === member.id)
          if (current?.provider !== member.provider || current?.model !== member.model) throw Error('成员配置已改变，请重试')
        }
        return engine.start(sid, {prompt:args.prompt,assignments:args.assignments,memberIds:args.memberIds,
          attachments:blocks.map(b=>b.attachment),visionMemberId:args.visionMemberId})
      }
      case 'join': {
        await validateMember(ctx.llm,args.member)
        const visionRoute=args.receiveImages===true ? await approveVisionRoute(ctx.llm,args.member,signal) : undefined
        return engine.join(sid, {member:args.member,task:args.task,taskId:args.taskId,visionRoute})
      }
      case 'stop': return engine.stop(sid,args.memberId)
      case 'summary': return engine.summary(sid,{memberId:args.memberId,taskId:args.taskId})
      case 'board': return engine.board(sid,{memberIds:args.participants,mode:args.mode,to:args.to,text:args.text,taskId:args.taskId})
      default: throw Error('未知协作操作')
    }
  }
  ctx.commands.register({name:'joint', description:'管理本会话的联合协作任务',input:{hint:'JSON',attachments:true},recordInput:false,
    async handler({agent,rawInput,attachments,signal}) {
      try { return {kind:'success',text:JSON.stringify(await action(agent,JSON.parse(rawInput),attachments,signal))} }
      catch (error) { return {kind:'error',text:error.message || String(error)} }
    }})
  ctx.commands.register({name:'joint-send',description:'在当前对话中将消息发送给选中的工作模型',input:{hint:'协作消息',attachments:true},recordInput:false,
    async handler({agent,rawInput,attachments,signal,commandId}) {
      try {
        const args=JSON.parse(rawInput)
        await chat.submitAdmitted(agent,{text:args.prompt,blocks:attachments,requestId:args.requestId||commandId,preview:args.preview,signal})
        return {kind:'success',text:'已发送给本轮工作模型'}
      } catch(error) { return {kind:'error',text:error.message||String(error)} }
    }})

  // Reads do not create a command/run row on every refresh. The browser owner
  // sees only the session explicitly selected by the requesting view.
  for (const name of ['models','snapshot','activity']) ctx.effect(() => ctx.webServer.register({kind:'exact',path:`/api/joint-work/v1/${name}`,auth:'required',
    async resource(request,peer) {
      if (peer?.principal?.kind !== 'owner') return new Response(null,{status:403})
      const sid = new URL(request.url).searchParams.get('sessionId')
      if (!sid || !/^[a-zA-Z0-9_-]{1,128}$/.test(sid)) return new Response(null,{status:400})
       try { const result = name === 'activity' ? engine.activity(sid) : name === 'snapshot' ? await snapshot(sid,request.signal) : await catalog(ctx.llm)
        return Response.json(result,{headers:{'Cache-Control':'no-store'}})
      } catch (error) { return Response.json({error:error.message},{status:500}) }
    }}))

  ctx.tools.register({name:'joint_workspace', description:'Read the current session collaboration roster, results and token usage, or request a summary from a selected member.',
    parameters:{type:'object',properties:{action:{type:'string',enum:['snapshot','summary']},memberId:{type:'string'},taskId:{type:'string'}},required:['action']},
    output:{schema:{type:'string'},render:(_args,value)=>[{type:'text',text:value}]},
    async execute(args,exec) {
      if (!['snapshot','summary'].includes(args.action)) throw Error('无效的操作')
      return JSON.stringify(await action(exec.agent,args,[],exec.signal))
    }})
}
