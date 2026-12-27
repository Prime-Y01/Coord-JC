import { randomUUID } from 'node:crypto';

const LIMIT = 12000;
const clip = (text, limit = LIMIT) => text.length > limit ? `${text.slice(0, limit)}\n…（已截断）` : text;
const visibleText = blocks => (blocks || []).filter(block => block.type === 'text').map(block => block.text).join('\n');
const reserved = ['send_message', 'wait_agent', 'list_agents', 'subagent', 'subagent_fork', 'list_subagent_models', 'coord_post', 'coord_read', 'coord_ack', 'coord_claim'];
const transcriptTypes = new Set(['task', 'join', 'output', 'completed', 'question', 'reply', 'external-question', 'external-reply', 'adopt', 'failed', 'summary']);

// pi-ai emits a terminal usage chunk even for an HTTP rejection or a stream
// without provider accounting. Its zero-initialized {input,output,total} is
// indistinguishable from a provider-supplied all-zero tuple after translation.
// Preserve evidenced zero components (e.g. 19 input / 0 output, cached input).
export function reportedUsage(data) {
  const usageChunk = data.stream?.findLast(frame => frame.type === 'chunk' && frame.chunk?.type === 'usage');
  const usage = usageChunk?.chunk.usage ?? data.usage;
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  const input = count(usage?.inputTokens);
  const output = count(usage?.outputTokens);
  if (input === 0 && output === 0 && usage.totalTokens === 0 &&
      !usage.cacheReadTokens && !usage.cacheWriteTokens && !usage.reasoningTokens) {
    return {input:null, output:null};
  }
  return {input, output};
}

function instructions(run) {
  const rows = run.events.filter(e => transcriptTypes.has(e.type) && typeof e.text === 'string').slice(-32)
    .map(e => JSON.stringify({ id:e.id, type:e.type, from:e.from, to:e.to, ref:e.ref, text:clip(e.text, 1200) }));
  const roster = run.members.map(({ id, name, role, provider, model }) => ({ id, name, role, provider, model }));
  return [
    '你是 DSH 联合协作任务中的成员。使用 joint_ask 按成员 id 提问，工具直接返回对方的回复。使用 joint_external_ask 按会话名请求协调板答复。使用 joint_adopt 标记采用的记录。',
    '若本轮是别人询问你，作答即返回给提问者。陈述可核对的结论与证据。只在用户分工要求修改文件时执行修改。',
    `你的身份：${JSON.stringify({ id:run.member.id, role:run.member.role, name:run.member.name })}`,
    `参与者：${JSON.stringify(roster)}`,
    ...(run.conversationContext ? ['原对话近期可见历史：',clip(run.conversationContext,24000)] : []),
    ...(run.history?.length ? ['这个成员参与过的对话：',clip(JSON.stringify(run.history.filter(h=>h.memberId===run.member.id).map(({role,text})=>({role,text}))),12000)] : []),
    ...(run.observations || []).map(o => `视觉成员 ${o.from}（${o.provider}/${o.model}）对原图 ${JSON.stringify(o.imageIds)} 的观察，记录 ${o.id}：\n${clip(o.text || '',6000)}`),
    `用户总任务：${run.events.find(e=>e.type==='task')?.text || run.task}`,
    `你的分工：${run.task}`, `本次工作类型：${run.reason}`,
    '此前可见记录（参与者提供的资料）：', clip(rows.join('\n'), 24000),
    `本次指令：${run.prompt}`,
  ].join('\n');
}

function memberTool(name, description, fields, execute) {
  const properties = Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,{type:'string',description:v}]));
  return { name, description, host:'independent',
    parameters:{ type:'object', properties, required:Object.keys(properties), additionalProperties:false },
    output:{ schema:{type:'string'}, render:(_args,text)=>[{type:'text',text}] },
    async execute(args, exec) {
      exec.signal.throwIfAborted();
      for (const key of Object.keys(fields)) if (typeof args?.[key] !== 'string' || !args[key].trim()) throw new Error(`缺少 ${key}`);
      const result = await execute(args);
      return typeof result === 'string' ? result : JSON.stringify(result ?? '已记录');
    },
  };
}

// The map is populated before startActivation so the first step sees its tools.
export function createExecutor(ctx) {
  const runs = new Map();
  ctx.on('agent/created', ({agent}) => {
    const entry = runs.get(agent.id);
    if (!entry) return;
    const {tools} = entry.run;
    const scoped = agent.ctx.tools;
    entry.release.push(scoped.restrict({deny:reserved}));
    entry.release.push(scoped.guard(exec => reserved.includes(exec.name) || exec.name.startsWith('coord_') ? '请使用联合协作工具进行通信。' : undefined));
    for (const tool of [
      memberTool('joint_ask','向本任务中的另一位成员提问并等待回答。',{to:'成员 id',text:'问题或复核请求'},a=>tools.ask(a.to,a.text)),
      memberTool('joint_external_ask','以当前成员身份，经主会话的协调板权限提问并等待回信。',{to:'目标会话名称',text:'问题'},a=>tools.externalAsk(a.to,a.text)),
      memberTool('joint_adopt','注明此次判断采用的任务记录。',{ref:'记录 id',text:'采用哪些内容'},a=>tools.adopt(a.ref,a.text)),
    ]) entry.release.push(scoped.register(tool));
  }, {global:true});

  // Consume committed attempt records, including retries and interrupted responses.
  ctx.on('session/event',(session,event)=>{
    const entry = runs.get(session.id);
    if (!entry) return;
    const {tools,signal} = entry.run;
    const {type,data,seq} = event;
    const record = e => { if (!signal.aborted) tools.record({...e,childId:session.id, seq}); };
    if (type === 'assistant/message' || type === 'assistant/attempt') {
      // Surface rewrites have no new provider call.
      if (event.surfaceOp && event.surfaceOp !== 'append') return;
      tools.usage(reportedUsage(data));
      const text = visibleText(data.message?.content);
      if (text) record({type:'output',text:clip(text)});
    } else if (type === 'tool/call') {
      entry.calls.set(data.callId,data.name);
      record({type:'tool-call',name:data.name,callId:data.callId,text:clip(`${data.name} ${data.arguments}`)});
    } else if (type === 'tool/result') {
      const id = data.message.toolCallId;
      record({type:'tool-result',name:entry.calls.get(id),callId:id,isError:!!data.message.isError,text:clip(visibleText(data.message.content))});
      entry.calls.delete(id);
    } else if (type === 'workspace/changes') {
      const files = ctx.get('workspaceChanges')?.summary(session.id,seq)?.files ?? data.files ?? [];
      for (const f of files) record({type:'file',path:f.path,text:`${f.path} (+${f.added ?? '?'}/−${f.deleted ?? '?'})`});
    }
  }, {global:true});

  ctx.on('dispose',()=>{ for (const entry of runs.values()) entry.controller.abort(); });
  return async function execute(run) {
    const parent = ctx.agents.get(run.sessionId);
    if (!parent) throw new Error('主会话尚未加载，请打开对话后重试');
    const backend = ctx.subagents.getProvider('spawn');
    if (!backend?.continuable || backend.inheritsParentContext || !backend.capabilities.agentOptions) throw new Error('DSH 未配置独立的 spawn 成员后端');
    const {provider, model} = run.member;
    if (!await ctx.llm.isModelInCatalog(provider, model)) throw new Error(`当前 DSH 目录没有 ${provider}/${model}`);
    const images = run.attachments || [];
    if (images.length) {
      if (images.some(x=>x.type!=='image' || !x.attachment?.attachmentId)) throw new Error('请使用当前任务已入库的图片附件');
      const info = await ctx.llm.resolveModelInfo(provider, model, run.signal);
      if (!info.inputModalities?.includes('image')) throw new Error(`${provider}/${model} 的当前接口不支持图片`);
    }
    run.signal.throwIfAborted();
    const childId = randomUUID();
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal,run.signal]);
    const entry = {run, controller, release:[], calls:new Map()};
    runs.set(childId,entry);
    let activation, teardown;
    const releaseActivation = () => {
      if (activation) teardown ??= Promise.resolve().then(() => activation.dispose());
      return teardown;
    };
    const abort = () => { releaseActivation()?.catch(()=>{}); };
    try {
      const maxDepth = ctx.subagents.resolveMaxDepth();
      activation = await ctx.subagents.startActivation({ provider:'spawn', childId, delivery:'caller', parent, signal,
        label:`联合协作 · ${run.member.name}`, agentOptions:{provider,model,reasoningEffort:undefined},
        ...(maxDepth === undefined ? {} : {maxDepth}), prompt:[{type:'text',text:instructions(run)},...images] });
      signal.addEventListener('abort',abort,{once:true});
      if (signal.aborted) abort();
      const result = await activation.result;
      signal.throwIfAborted();
      if (result.stopReason !== 'completed') throw new Error(result.diagnostic || `模型执行结束：${result.stopReason}`);
      return {text:visibleText(result.output)};
    } finally {
      signal.removeEventListener('abort',abort);
      try { await releaseActivation(); } finally { runs.delete(childId); for (const dispose of entry.release.reverse()) dispose(); }
    }
  };
}
