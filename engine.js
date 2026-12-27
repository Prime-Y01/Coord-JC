import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { routeImages } from './vision.js';

const now = () => new Date().toISOString();
const copy = value => structuredClone(value);
function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`缺少 ${field}`);
  return value.trim();
}
function memberRecord(value) {
  return { id: required(value.id, 'member.id'), provider: required(value.provider, 'provider'), model: required(value.model, 'model'), name: value.name || value.label || value.model, role: value.role || '', temporary: !!value.temporary, status: 'idle', task: '', taskId: null, waitingFor: [] };
}
function summary(events) {
  const total = { calls: 0, input: null, output: null, missingInput: 0, missingOutput: 0 };
  const byMember = Object.create(null);
  for (const event of events) {
    if (event.type !== 'usage') continue;
    byMember[event.from] ??= { calls: 0, input: null, output: null, missingInput: 0, missingOutput: 0 };
    for (const row of [total, byMember[event.from]]) {
      row.calls++;
      for (const key of ['input', 'output']) {
        const count = event[key];
        if (Number.isSafeInteger(count) && count >= 0) row[key] = (row[key] ?? 0) + count;
        else row[key === 'input' ? 'missingInput' : 'missingOutput']++;
      }
    }
  }
  return { total, byMember };
}
export class JointEngine {
  constructor({ dir, execute, externalAsk, onChange, onEvent }) {
    if (typeof execute !== 'function') throw new Error('需要模型执行器');
    Object.assign(this, { dir, execute, externalAsk, onChange, onEvent });
    this.sessions = new Map();
    if (dir) mkdirSync(dir, { recursive: true });
  }
  _load(sid) {
    required(sid, 'sessionId');
    if (this.sessions.has(sid)) return this.sessions.get(sid);
    const path = this.dir && join(this.dir, createHash('sha256').update(sid).digest('hex') + '.json');
    let state = { sessionId: sid, members: [], defaultVision: null, tasks: [], events: [] };
    if (path) {
      try { state = JSON.parse(readFileSync(path, 'utf8')); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    state.includeCurrent ??= state.includePrimary ?? true;
    state.chatEnabled ??= false;
    state.defaultVisionRoute ??= null;
    state.nextVisionRoute ??= null;
    const s = { path, state, runs: new Map(), waits: new Map(), earlyReplies: new Map(), observations:new Map() };
    this.sessions.set(sid, s);
    for (const m of state.members) if (['running','waiting'].includes(m.status)) {
      m.status = 'stopped'; m.waitingFor = [];
      this._push(s, { type: 'stopped', from: m.id, taskId: m.taskId, text: '上次运行已中断' });
    }
    return s;
  }
  _save(s) {
    if (s.path) {
      const tmp = s.path + '.tmp';
      writeFileSync(tmp, JSON.stringify(s.state), { mode: 0o600 });
      renameSync(tmp, s.path);
    }
    this.onChange?.(s.state.sessionId);
  }
  _push(s, data) {
    const event = { ...Object.fromEntries(Object.entries(data).filter(([,v])=>v!==undefined)), id: randomUUID(), time: now() };
    s.state.events.push(event); this._save(s);
    this.onEvent?.(s.state.sessionId,copy(event));
    return event;
  }
  activity(sid) {
    return this._load(sid).state.members.filter(member=>['running','waiting'].includes(member.status))
      .map(({id,model,status,waitingFor})=>({id,model,status,waitingFor}))
  }
  snapshot(sid) {
    const state = this._load(sid).state;
    const result = copy(state);
    for (const task of result.tasks) {
      task.attachments = task.attachments.map(({ data, bytes, base64, ...descriptor }) => descriptor);
      delete task.conversationContext;
      delete task.history;
    }
    result.usage = summary(state.events);
    return result;
  }
  record(sid, event) { return copy(this._push(this._load(sid), event)); }
  _member(s, id) {
    const member = s.state.members.find(m => m.id === id);
    if (!member) throw new Error(`找不到成员 ${id}`);
    return member;
  }
  _identity(s,member) {
    const stored=s.state.tasks.flatMap(t=>t.roster || []).find(m=>m.id===member.id) || s.state.members.find(m=>m.id===member.id);
    if (stored && (stored.provider!==member.provider || stored.model!==member.model)) throw new Error('该成员 ID 已绑定其他型号，请为新成员指定独立 ID');
  }
  configure(sid, { members, defaultVision, includePrimary, includeCurrent, defaultVisionRoute, nextVisionRoute, chatEnabled }) {
    const s = this._load(sid);
    if (members !== undefined) {
      const next = members.map(memberRecord);
      for (const m of next) this._identity(s,m);
      const ids = new Set(next.map(m => m.id));
      if (ids.size !== next.length) throw new Error('成员 ID 重复');
      for (const current of s.state.members) {
        const configured = next.find(m => m.id === current.id);
        if (configured && [...s.runs.values()].some(r => r.member === current) && (configured.provider !== current.provider || configured.model !== current.model)) throw new Error('成员工作中，不能更换模型');
        if (!configured && !current.temporary && [...s.runs.values()].some(r => r.member === current)) throw new Error('请先停止要移除的成员');
      }
      s.state.members = next.map(m => {
        const current = s.state.members.find(x => x.id === m.id);
        return current ? Object.assign(current, { name:m.name, role:m.role, provider:m.provider, model:m.model, temporary:m.temporary }) : m;
      }).concat(s.state.members.filter(m => m.temporary && !ids.has(m.id)));
    }
    if (defaultVision !== undefined) s.state.defaultVision = defaultVision;
    if ((includeCurrent ?? includePrimary) !== undefined) s.state.includeCurrent = !!(includeCurrent ?? includePrimary);
    if (defaultVisionRoute !== undefined) s.state.defaultVisionRoute = copy(defaultVisionRoute);
    if (nextVisionRoute !== undefined) s.state.nextVisionRoute = copy(nextVisionRoute);
    if (chatEnabled !== undefined) s.state.chatEnabled = !!chatEnabled;
    this._save(s); return this.snapshot(sid);
  }
  startChat(sid, options) {
    const s = this._load(sid);
    const sourceMessageId = options.sourceMessageId ?? options.messageId;
    if (sourceMessageId && s.state.tasks.some(t => t.sourceMessageId === sourceMessageId)) return this.snapshot(sid);
    const ids = new Set(options.memberIds ?? s.state.members.filter(m => !m.temporary).map(m => m.id));
    const extra = [];
    function include(member) {
      if (!member) return;
      const same = [...s.state.members,...extra].find(m => m.provider === member.provider && m.model === member.model && ids.has(m.id));
      if (same) return same.id;
      const record=memberRecord({...member,temporary:true});
      if (!s.state.members.some(m=>m.id===record.id)) extra.push(record);
      ids.add(record.id);
      return record.id;
    }
    const includePrimary = options.includeCurrent ?? options.includePrimary ?? s.state.includeCurrent;
    const primaryMemberId = includePrimary ? include(options.currentMember) : undefined;
    const workers=new Set(ids);
    const fallbackId = options.fallbackMember && include(options.fallbackMember);
    for (const m of [options.currentMember,options.fallbackMember].filter(Boolean)) this._identity(s,m);
    const visionMemberId = fallbackId ?? options.visionMemberId ?? s.state.defaultVision;
    const visionRoutes=(options.visionRoutes ?? []).map(route=>{
      const id=route.memberId===options.currentMember?.id && primaryMemberId ? primaryMemberId : route.memberId===options.fallbackMember?.id && fallbackId ? fallbackId : route.memberId;
      const member=[...s.state.members,...extra].find(m=>m.id===id && ids.has(id));
      if (!member || route.provider!==member.provider || route.model!==member.model) throw new Error('图片接收方与本轮成员不一致');
      return {...route,memberId:id};
    });
    if (options.attachments?.length && !visionRoutes.length) throw new Error('尚未确认接收图片的模型');
    const observerId=visionRoutes.find(r=>r.memberId===visionMemberId)?.memberId ?? visionRoutes[0]?.memberId;
    const chat={sourceMessageId,primaryMemberId,conversationContext:options.conversationContext || '',history:options.history || [],visionRoutes,observerId,observerOnly:!!fallbackId && !workers.has(fallbackId),chat:true};
    s.state.members.push(...extra);
    try {
      return this.start(sid,{...options,memberIds:[...ids],visionMemberId:observerId,chat});
    } catch(error) {
      s.state.members=s.state.members.filter(m=>!extra.includes(m) || m.taskId);
      throw error;
    }
  }
  start(sid, { prompt, assignments = {}, memberIds, attachments = [], visionMemberId, chat }) {
    required(prompt, '任务');
    const s = this._load(sid);
    const selected = [...new Set(memberIds ?? s.state.members.filter(m => !m.temporary).map(m => m.id))].map(id => this._member(s,id));
    if (!selected.length) throw new Error('请选择协作成员');
    if (selected.some(m => [...s.runs.values()].some(r => r.member === m && !(chat && r.task.chat)))) throw new Error('所选成员已有活动任务');
    const vision = visionMemberId ?? s.state.defaultVision;
    if (attachments.length && !selected.some(m => m.id === vision)) throw new Error('请选择本轮接收图片的成员');
    const recipient = selected.find(m => m.id === vision);
    const visionRoute = recipient && { memberId:recipient.id, model:recipient.model, provider:recipient.provider };
    const task = { id: randomUUID(), prompt, attachments: copy(attachments), visionMemberId: vision, visionRoute, roster: selected.map(memberRecord), time: now(), assignments: Object.create(null), ...chat };
    for (const m of selected) task.assignments[m.id] = (Array.isArray(assignments) ? assignments.find(a => a.memberId === m.id)?.task : Object.hasOwn(assignments,m.id) && assignments[m.id]) || prompt;
    if (chat) this.supersedeChat(sid,chat.sourceMessageId);
    s.state.tasks.push(task);
    this._push(s,{ type:'task', taskId:task.id, from:'user', text:prompt });
    if (attachments.length) for (const route of task.visionRoutes ?? [visionRoute]) this._push(s,{type:'image-route',from:'user',to:route.memberId,text:'本任务的图片接收方',...route,imageIds:attachments.map(a=>a.attachmentId),taskId:task.id});
    if (chat && attachments.length) s.state.nextVisionRoute=null;
    for (const m of selected) {
      if (task.observerOnly && m.id===task.observerId) continue;
      this._launch(s,m,task,'task',task.assignments[m.id]);
    }
    return this.snapshot(sid);
  }
  join(sid,{ member, task, taskId, visionRoute }) {
    const s = this._load(sid);
    const parent = s.state.tasks.find(t => t.id === (taskId ?? s.state.tasks.at(-1)?.id));
    if (!parent) throw new Error('找不到要加入的任务');
    this._identity(s,member);
    if (visionRoute && (visionRoute.memberId!==member.id || visionRoute.provider!==member.provider || visionRoute.model!==member.model)) throw new Error('加入成员与确认的图片接收方不一致');
    let m = s.state.members.find(x => x.id === member.id);
    if (m && [...s.runs.values()].some(r => r.member === m)) throw new Error('成员正在工作');
    if (!m) { m = memberRecord({ ...member, temporary:true }); s.state.members.push(m); }
    if (visionRoute && parent.attachments.length && parent.chat && !parent.visionRoutes.some(r=>r.memberId===m.id)) {
      parent.visionRoutes.push(copy(visionRoute));
      this._push(s,{type:'image-route',from:'user',to:m.id,...visionRoute,imageIds:parent.attachments.map(a=>a.attachmentId),taskId:parent.id});
    }
    parent.roster ??= []; if (!parent.roster.some(x=>x.id===m.id)) parent.roster.push(memberRecord(m));
    parent.assignments[m.id] = task || parent.prompt;
    this._push(s,{ type:'join', from:m.id, taskId:parent.id, text:parent.assignments[m.id] });
    this._launch(s,m,parent,'join',parent.assignments[m.id]);
    return this.snapshot(sid);
  }
  _status(s,m,fallback) {
    const runs = [...s.runs.values()].filter(r => r.member === m);
    const waits = [...s.waits.values()].filter(w => w.run?.member === m);
    m.waitingFor = [...new Set(waits.map(w => w.to))];
    m.status = runs.some(r => !waits.some(w => w.run === r)) ? 'running' : runs.length ? 'waiting' : fallback;
  }
  _launch(s,m,task,reason,prompt,query) {
    const run = { id:randomUUID(), member:m, task, reason, started:Date.now(), controller:new AbortController(), chain:[...(query?.run?.chain ?? []),m.id], query };
    s.runs.set(run.id,run);
    m.exited=false;
    m.taskId=task.id; m.task=task.assignments[m.id] || prompt; this._status(s,m,'running');
    const sid=s.state.sessionId, signal=run.controller.signal;
    const common = { from:m.id, taskId:task.id, runId:run.id };
    const active = () => { if (signal.aborted || !s.runs.has(run.id)) throw new Error('成员已停止'); };
    const emit = event => this._push(s,{ ...event,...common });
    const usage = (counts = {}) => emit({type:'usage', input:counts?.input ?? null, output:counts?.output ?? null, provider:m.provider, model:m.model });
    const tools = {
      ask:(to,text) => { active(); return this._request(s,run,to,text,false); },
      externalAsk:(to,text) => { active(); return this._request(s,run,to,text,true); },
      adopt:(ref,text) => { active(); return this.adopt(sid,{ ...common,ref,text }); },
      record:event => { active(); return copy(emit(event)); },
      usage:counts => { usage(counts); run.reported=true; },
    };
    emit({type:'running',text:prompt,ref:query?.ref,reason});
    Promise.resolve().then(async () => {
      active();
      const route=task.chat ? task.visionRoutes.find(r=>r.memberId===m.id) : task.visionRoute;
      const images = task.attachments.length ? routeImages(copy(task.attachments),m,route) : [];
      if (task.chat && task.attachments.length && !images.length && !task.observation) {
        await this._observe(s,run); active();
      }
      const primary=m.id===task.primaryMemberId;
      const history=(task.history || []).filter(row=>row.memberId===m.id || (primary && !row.memberId));
      const result = await this.execute({sessionId:sid,taskId:task.id,runId:run.id,member:copy(m),members:copy(s.state.members.filter(member=>Object.hasOwn(task.assignments,member.id))),prompt,task:task.assignments[m.id] || prompt,attachments:images,history:copy(history),conversationContext:primary?task.conversationContext || '':'',observations:task.observation?[copy(task.observation)]:[],events:copy(s.state.events.filter(e=>e.taskId===task.id)),signal,reason,tools});
      if (!run.reported) usage(result?.usage);
      active();
      const text=typeof result==='string' ? result : result?.text || '';
      if (reason==='observation' && !text.trim()) throw new Error('看图成员未提供观察');
      if (query && s.waits.has(query.ref)) this.reply(sid,{from:m.id,ref:query.ref,text});
      this._finish(s,run,'completed',text);
    }).catch(error => {
      if (!s.runs.has(run.id)) return;
      if (query && s.waits.has(query.ref)) this._settle(s,query,null,error);
      this._finish(s,run,'failed',String(error?.message || error));
    });
  }
  _observe(s,run) {
    const {task}=run;
    const observer=this._member(s,task.observerId);
    const ref=randomUUID();
    const first=!s.observations.has(task.id);
    if (first) s.observations.set(task.id, new Set());
    const promise=new Promise((resolve,reject)=>{
      const w={ref,from:run.member.id,to:observer.id,run,resolve,reject};
      s.observations.get(task.id).add(w); s.waits.set(ref,w);
      this._status(s,run.member,'waiting');
      this._push(s,{type:'waiting',from:run.member.id,to:observer.id,taskId:task.id,ref,text:'等待原图观察'});
    });
    if (first) this._launch(s,observer,task,'observation','请读取本轮原图，说明与任务相关的可核对细节，并标注无法辨认之处。');
    return promise;
  }
  _finish(s,run,status,text) {
    s.runs.delete(run.id);
    const {task,member}=run;
    if (run.reason==='observation') {
      if (status==='completed') {
        task.observation=this._push(s,{type:'observation',taskId:task.id,from:member.id,provider:member.provider,model:member.model,imageIds:task.attachments.map(a=>a.attachmentId),text});
      }
      const pending=s.observations.get(task.id) || [];
      s.observations.delete(task.id);
      for (const wait of pending) this._settle(s,wait,text,status==='completed'?undefined:new Error(`看图任务${status==='stopped'?'已停止':'失败'}：${text}`));
    }
    this._status(s,run.member,status);
    if (run.member.temporary && ![...s.runs.values()].some(r=>r.member===run.member)) run.member.exited=true;
    this._push(s,{ type:status, taskId:run.task.id, from:run.member.id, runId:run.id, ref:run.query?.ref,reason:run.reason,elapsedMs:run.started===undefined?undefined:Date.now()-run.started,text });
  }
  _request(s,run,to,text,external) {
    required(to,'收件人'); required(text,'问题');
    let target;
    if (external) { if (!this.externalAsk) throw new Error('协调板接口不可用'); }
    else {
      target=this._member(s,to);
      if (target.exited && !(run.task.chat && run.task.observerId===target.id)) throw new Error('临时成员已退出，请先重新加入任务');
      if (run.chain.includes(to)) throw new Error('问题已形成循环，请直接回答当前问题');
      if (target.taskId !== run.task.id || !Object.hasOwn(run.task.assignments,to)) throw new Error('收件人未参与当前任务');
      if (target.status==='stopped' || target.status==='failed') throw new Error('收件人已停止或失败');
    }
    const ref = randomUUID();
    const promise = new Promise((resolve,reject) => {
      const wait = {ref,from:run.member.id,to,run,external,resolve,reject};
      s.waits.set(ref,wait); this._status(s,run.member,'running');
      this._push(s,{type:external?'external-question':'question', from:wait.from,to,ref,text,taskId:run.task.id});
      if (external) this._sendBoard(s,[wait],{sessionId:s.state.sessionId,from:wait.from,memberIds:[wait.from],mode:'separate',to,text,taskId:run.task.id,ref,signal:run.controller.signal}).catch(e=>this._settle(s,wait,null,e));
      else this._launch(s,target,run.task,'question',text,wait);
    });
    return promise;
  }
  ask(sid,{from,to,text,taskId}) {
    const s=this._load(sid);
    const run=[...s.runs.values()].find(r=>r.member.id===from && (!taskId || r.task.id===taskId));
    if (!run) throw new Error('提问成员没有活动任务');
    return this._request(s,run,to,text,false);
  }
  _settle(s,wait,text,error) {
    if (!s.waits.delete(wait.ref)) return;
    this._status(s,wait.run.member,'running');
    if (error) {
      this._push(s,{type:'question-error',taskId:wait.run.task.id,from:wait.to,to:wait.from,ref:wait.ref,text:String(error?.message || error)});
      wait.reject(error);
    } else wait.resolve(text);
  }
  reply(sid,{from,ref,text}) {
    const s=this._load(sid), wait=s.waits.get(ref);
    if (!wait || wait.external || from!==wait.to) throw new Error('问题与回复人不匹配');
    this._settle(s,wait,text);
    return copy(this._push(s,{type:'reply',from,to:wait.from,ref,text,taskId:wait.run.task.id}));
  }
  boardReceipts(sid) {
    return copy(this._load(sid).state.events.filter(e=>e.type==='external-sent' && e.receipt).map(e=>e.receipt));
  }
  async _sendBoard(s,waits,request) {
    const {taskId,mode,memberIds,to,text,ref}=request;
    const key=JSON.stringify([taskId,mode,[...memberIds].sort(),to.trim(),text.trim()]);
    const prior=s.state.events.find(e=>e.type==='external-sent' && e.requestKey===key);
    const result=prior?.receipt ?? await this.externalAsk(request);
    const externalId=required(typeof result==='string' ? result : result?.id,'协调板消息编号');
    for (const wait of waits) wait.externalId=externalId;
    let sent=s.state.events.find(e=>e.type==='external-sent' && e.externalId===externalId);
    const sender={from:memberIds.join(', '),memberIds,to,ref,externalId,taskId,requestKey:key};
    if (sent) this._push(s,{type:'external-reused',...sender});
    else {
      const receipt=typeof result==='string' ? {id:result} : copy(result);
      receipt.answers=[]; receipt.replies=[];
      sent=this._push(s,{type:'external-sent',...sender,receipt});
    }
    const returned=prior ? [] : result?.answers ?? [];
    const early=s.earlyReplies.get(externalId) ?? [];
    s.earlyReplies.delete(externalId);
    for (const answer of [...early,...returned.map(a=>({ref:externalId,replyId:a.id,from:a.from,text:a.text}))]) {
      this.externalReply(s.state.sessionId,answer);
    }
    // A cached answer may have been delivered to earlier participants already.
    const latest=sent.receipt?.answers?.at(-1);
    if (latest) for (const wait of waits) this._settle(s,wait,latest.text);
  }
  externalReply(sid,{ref,from,text,replyId}) {
    const s=this._load(sid);
    const matches=[...s.waits.values()].filter(w=>w.external && (w.ref===ref || w.group===ref || w.externalId===ref));
    const sent=s.state.events.find(e=>e.type==='external-sent' && e.externalId===ref);
    if (!matches.length && !sent && [...s.waits.values()].some(w=>w.external && !w.externalId)) {
      if (s.earlyReplies.size>=100) s.earlyReplies.delete(s.earlyReplies.keys().next().value);
      const queue=s.earlyReplies.get(ref) ?? [];
      if (!replyId || !queue.some(a=>a.replyId===replyId)) queue.push({ref,from,text,replyId});
      s.earlyReplies.set(ref,queue);
      return true;
    }
    if (!sent && !matches.length) return false;
    if (!replyId || !s.state.events.some(e=>e.type==='external-reply' && e.replyId===replyId && e.externalId===ref)) {
      if (sent?.receipt) {
        sent.receipt.answers.push({id:replyId,ref,from,text});
        if (replyId) sent.receipt.replies.push(replyId);
      }
      const participants=sent?.memberIds ?? matches.map(w=>w.from);
      this._push(s,{type:'external-reply',from,to:participants.join(', '),memberIds:participants,ref:sent?.ref ?? matches[0]?.ref,externalId:ref,replyId,text,taskId:sent?.taskId ?? matches[0]?.run.task.id});
    }
    for (const wait of matches) this._settle(s,wait,text);
    return true;
  }
  _task(s,taskId) {
    const task=s.state.tasks.find(t=>t.id===(taskId ?? s.state.tasks.at(-1)?.id));
    if (!task) throw new Error('找不到任务');
    return task;
  }
  summary(sid,{memberId,taskId}) {
    const s=this._load(sid), task=this._task(s,taskId);
    let member=s.state.members.find(m=>m.id===memberId);
    if (!member) {
      const historical=task.roster?.find(m=>m.id===memberId);
      if (!historical) throw new Error('找不到汇总成员');
      member=memberRecord({...historical,temporary:true}); s.state.members.push(member);
    }
    if ([...s.runs.values()].some(r=>r.member===member && r.task!==task)) throw new Error('成员正在执行其他任务');
    task.assignments[memberId] ??= task.prompt;
    this._launch(s,member,task,'summary','请汇总该任务已有的可见结论，注明来源、分歧与未解决的问题。');
    return this.snapshot(sid);
  }
  board(sid,{memberIds,to,text,mode='joint',taskId}) {
    required(to,'收件人'); required(text,'问题');
    if (!this.externalAsk) throw new Error('协调板接口不可用');
    if (!['joint','separate'].includes(mode)) throw new Error('未知提问模式');
    const s=this._load(sid), task=this._task(s,taskId);
    const members=[...new Set(memberIds ?? Object.keys(task.assignments))].map(id=>this._member(s,id));
    if (!members.length || members.some(m=>!Object.hasOwn(task.assignments,m.id))) throw new Error('请选择参与当前任务的成员');
    if (members.some(m=>[...s.runs.values()].some(r=>r.member===m && r.task!==task))) throw new Error('成员正在执行其他任务');
    for (const group of mode==='joint' ? [members] : members.map(m=>[m])) {
      const ref=randomUUID(), ids=group.map(m=>m.id);
      const waits=group.map(member=>{
        const run={id:randomUUID(),member,task,controller:new AbortController()};
        s.runs.set(run.id,run); member.taskId=task.id; member.task=task.assignments[member.id];
        const w={ref:randomUUID(),group:ref,from:member.id,to,run,external:true,
          resolve:answer=>{s.runs.delete(run.id); this._launch(s,member,task,'external-reply',answer);},
          reject:error=>{ if (!run.controller.signal.aborted) this._finish(s,run,'failed',String(error.message || error)); }};
        s.waits.set(w.ref,w); this._status(s,member,'waiting'); return w;
      });
      this._push(s,{type:'external-question',from:ids.join(', '),memberIds:ids,to,ref,text,taskId:task.id});
      this._sendBoard(s,waits,{sessionId:sid,from:ids[0],memberIds:ids,mode,to,text,taskId:task.id,ref}).catch(error=>{for (const w of waits) this._settle(s,w,null,error);});
    }
    return this.snapshot(sid);
  }
  adopt(sid,{from,ref,text,taskId}) {
    const s=this._load(sid); this._member(s,from);
    const source=s.state.events.find(e=>e.id===ref && (!taskId || e.taskId===taskId));
    if (!source) throw new Error('找不到来源记录');
    return copy(this._push(s,{type:'adopt',from,to:source.from,ref,text:text || '',taskId:source.taskId}));
  }
  supersedeChat(sid,requestId) {
    const s=this._load(sid);
    const runs=[...s.runs.values()].filter(run=>run.task.chat);
    for (const run of runs) run.task.supersededBy=requestId;
    for (const member of new Set(runs.map(run=>run.member))) this.stop(sid,member.id,'已转入新消息');
  }
  hasRuns(sid,taskId) { return [...(this.sessions.get(sid)?.runs.values() ?? [])].some(r=>r.task.id===taskId); }
  activeChatTask(sid) {
    const run=[...(this.sessions.get(sid)?.runs.values() ?? [])].find(r=>r.task.chat);
    return run && {id:run.task.id};
  }
  stopTask(sid,taskId) {
    const members=new Set([...(this.sessions.get(sid)?.runs.values() ?? [])].filter(run=>run.task.id===taskId).map(run=>run.member.id));
    for (const id of members) this.stop(sid,id);
  }
  stop(sid,memberId,reason='成员已停止') {
    const s=this._load(sid),m=this._member(s,memberId);
    const error = new Error(reason);
    for (const run of [...s.runs.values()].filter(r=>r.member===m)) {
      run.controller.abort(error);
      for (const w of [...s.waits.values()]) if (w.run===run || run.query===w) this._settle(s,w,null,error);
      this._finish(s,run,'stopped',error.message);
    }
    return this.snapshot(sid);
  }
  dispose() {
    for (const [sid,s] of this.sessions) for (const member of s.state.members) this.stop(sid,member.id);
  }
}
