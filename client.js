window.__ModuleLoader__.load({
  id: '@local/joint-work',
  factory(require) {
    const React = require('react')
    const {DisclosureRow, MarkdownText, Button, StateDot} = require('@deepseek-ai/dsh-client-ui-primitives/client')
    const h = React.createElement
    const { useState, useEffect, useRef } = React
    const id = 'joint-work'
    const en = {
      '协作空间':'Collaboration', '协作模型':'Team models', '工作记录':'Work log', '发起任务':'New task', '我的阵容':'Team', '成员':'Members', '设置阵容':'Edit team', '添加常驻成员':'Add permanent member', '保存阵容':'Save team', '移除':'Remove', '选择型号':'Select a model', '职责':'Role', '默认看图成员':'Default image reader', '临时加人':'Invite a reviewer', '本轮任务':'Task brief', '共同问题':'Shared question', '单独分工（可选）':'Individual assignments (optional)', '输入成员的具体任务':'Describe this member’s assignment', '发送一次，并行开始':'Send once and start', '选择任务':'Choose task', '贴图或选择图片':'Paste or select images', '本次图片仅发送给':'Images for this submission go only to', '请选择看图成员':'Choose an image reader', '选择图片接收方':'Select image recipient', '无可用视觉成员，请先添加支持图片的型号。':'Add a team member with verified image support first.', '支持图片':'Image input', '关闭':'Close', '刷新':'Refresh', '读取中…':'Loading…', '未提供':'Not provided', '输入':'Input', '输出':'Output', '次调用':'calls', '次未提供':'missing', '会话用量':'Session usage', '合计':'Total', '常驻':'Permanent', '临时':'Temporary', '运行中':'Running', '等待':'Waiting', '已完成':'Completed', '失败':'Failed', '已停止':'Stopped', '就绪':'Ready', '任务':'Tasks', '停止':'Stop', '参与成员':'Participants', '全部成员':'All members', '全部任务':'All tasks', '没有工作记录':'No matching work recorded.', '请先添加常驻成员。':'Add a permanent team member to begin.', '选择成员':'Choose a member', '汇总结论':'Summarize findings', '协调板':'Coordination board', '目标会话或角色':'Session or role', '问题':'Question', '共同提问 · 发送一次':'Ask jointly · send once', '分别提问':'Ask separately', '发送提问':'Send question', '发送方式':'Delivery', '开始审查':'Start review', '审查任务':'Review assignment', '当前任务':'Current task', '结论与操作':'Results and actions', '关联记录':'Related event', '查看详情':'Details', '按成员筛选':'Filter by member', '按任务筛选':'Filter by task', '图片':'Images', '图片格式不受支持':'Unsupported image format', '未选择':'None', '无法读取':'Could not load', '操作失败':'Operation failed', '已提交':'Submitted', '记录数':'Events', '未执行':'No calls', '保存后，新任务将使用此阵容。':'Save this team to use it for future tasks.', '现有任务':'Existing tasks', '重试':'Retry', '原图':'Original image', '显示更多':'Show more', '未命名成员':'Unnamed member', '用量':'Usage', '结果':'Result', '回复':'Reply', '文件':'File', '错误':'Error', '提问':'Question', '工具调用':'Tool call', '工具结果':'Tool result', '已采用':'Adopted', '视觉观察':'Image observation', '成员标识':'Member ID', '暂时没有任务':'No tasks yet', '会话所有者权限不足':'Session owner access required', '执行中…':'Working…', '处理前请保存阵容。':'Save the team before submitting.', '清除':'Clear', '查看图片':'View image', '服务商':'Provider', '型号':'Model', '参与本轮':'Participate in this task', '工作记录会在成员执行后出现。':'The work log will appear when a member starts.', '已有其他页面更新了阵容，请重新打开编辑器。':'The team changed in another view. Reopen the editor.', '不超过 4 张图片、总大小不超过 16 MiB。':'Select at most 4 images totaling at most 16 MiB.', '载入更多':'Load more', '编辑分工':'Edit assignments', '按时间从早到晚':'Oldest first', '加入当前任务':'Join task', '协作选项':'Collaboration actions', '复制标识':'Copy ID', '选择操作':'Action', '发起新的协作任务':'Start a collaboration task', '模型独立回答共同问题，也可填写各自的分工。':'Members independently answer the shared question or work on their assignments.', '提交后可在协作空间跟进结果。':'Follow the results in the collaboration tab.', '原图标识':'Original image ID', '配置已过期，请重新选择成员。':'Team changed. Please select the recipients again.', '按成员分别发问时可为每人填写不同问题。':'When asking separately, use a different question for each member.', '请等待操作结束再关闭。':'Wait for the operation to finish before closing.'
    }
    Object.assign(en, {'目标会话全名或 ID':'Full session title or ID','跨会话提问':'Board question','协调板已发送':'Posted to board','跨会话回复':'Board reply','提问失败':'Question failed','图片接收方':'Image recipient','成员加入':'Member joined','模型输出':'Model output','成员已退出':'Member exited','先前成员':'Previous member','所读原图':'Source images','提问内容':'Question details'})
    Object.assign(en, {'主会话':'Main session','成员小计':'Team subtotal','按型号累计':'Totals by model','主会话用量暂无法读取，当前合计仅含协作成员。':'Main-session usage is unavailable. The total currently covers team members only.'})
    Object.assign(en, {'打开成员对话':'Open member conversation'})
    function buildDictionaries() {
      const english = { ...en, ...teamCopy, ...ledgerCopy }
      return { en:english, zh:Object.fromEntries(Object.keys(english).map(key => [key,key])) }
    }
    const css = `
      .jw-page,.jw-dialog{font:inherit;color:var(--dsw-alias-label-primary);box-sizing:border-box;overflow-wrap:anywhere}.jw-page{isolation:isolate;margin:0 auto;width:min(100%,1040px);padding:20px clamp(12px,3vw,28px) 40px}.jw-page h2,.jw-dialog h2{font-size:21px;margin:0}.jw-page h3,.jw-dialog h3{font-size:15px;margin:0}.jw-page p,.jw-dialog p{margin:5px 0}.jw-sub,.jw-page small,.jw-dialog small{font-size:12px;color:var(--dsw-alias-label-secondary)}.jw-row,.jw-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.jw-head{justify-content:space-between;margin-bottom:12px}.jw-card{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:14px;margin:12px 0;background:var(--dsw-alias-bg-base)}.jw-counts{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap;font-variant-numeric:tabular-nums}.jw-counts strong{font-size:20px}.jw-members{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(235px,100%),1fr));gap:8px}.jw-member{padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;display:grid;align-content:start;gap:4px}.jw-badge{font-size:11px;padding:2px 6px;background:var(--dsw-alias-bg-layer-2);border-radius:5px}.jw-badge[data-state=running]{color:var(--dsw-alias-brand-primary)}.jw-badge[data-state=failed],.jw-error{color:var(--dsw-alias-state-error-primary)}.jw-badge[data-state=waiting]{color:var(--dsw-alias-state-warn-primary)}.jw-badge[data-state=completed]{color:var(--dsw-alias-state-success-primary)}
      .jw-ui :is(button,select,textarea,input:not([type=checkbox])){box-sizing:border-box;max-width:100%;font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-base);padding:6px 9px}.jw-ui button,.jw-ui summary,.jw-trigger{cursor:pointer}.jw-ui button:disabled,.jw-ui fieldset:disabled{opacity:.55;cursor:default}.jw-ui button:hover:not(:disabled),.jw-trigger:hover{background:var(--dsw-alias-bg-layer-2)}.jw-ui button.jw-main{color:var(--dsw-alias-brand-primary);font-weight:600}.jw-ui :focus-visible,.jw-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}.jw-ui fieldset{border:0;margin:0;padding:0;min-width:0}.jw-ui textarea,.jw-wide{width:100%}.jw-ui textarea{resize:vertical;min-height:58px;display:block}.jw-ui label.jw-field{display:grid;gap:5px;margin:8px 0;font-size:13px}.jw-list{list-style:none;margin:0;padding:0}.jw-list>li{border-top:1px solid var(--dsw-alias-border-l1);padding:8px 0}.jw-list time{font-variant-numeric:tabular-nums}.jw-ui pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0;font:inherit}.jw-ui summary{font-size:13px}.jw-event{scroll-margin:20px}.jw-event:target{outline:2px solid var(--dsw-alias-brand-primary)}.jw-ui .jw-tasklabel{font-size:12px}.jw-trigger{font:inherit;font-size:12px;white-space:nowrap;border:0;border-radius:6px;color:var(--dsw-alias-label-secondary);background:transparent;padding:5px}
      .jw-dialog{width:min(620px,calc(100vw - 24px));max-height:85dvh;overflow:auto;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:16px}.jw-dialog::backdrop{background:var(--dsw-alias-bg-overlay);opacity:.6}.jw-forms{margin-top:12px}.jw-forms>summary{padding:7px 0}.jw-check{display:inline-flex;align-items:center;gap:4px;font-size:13px}.jw-notice{padding:8px 0}.jw-picker{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.jw-pics{display:flex;flex-wrap:wrap;gap:8px}.jw-pics figure{margin:0}.jw-pics img{max-width:125px;height:72px;object-fit:contain}.jw-file{font-size:12px}.jw-ui progress{width:100%;height:3px}.jw-ui button.jw-link{border:none;color:var(--dsw-alias-brand-primary);background:none;padding:0}.jw-summary{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.jw-summary>small:last-child{margin-left:auto}.jw-controls{margin-bottom:12px}.jw-empty{padding:10px 0}.jw-tabs button[aria-pressed=true]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
      .jw-trigger{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:220px;height:28px;padding:0 4px 0 12px;border:0;border-radius:var(--dsw-radius-sm);outline:none;background:transparent;color:var(--dsw-alias-label-secondary);font-family:inherit;font-size:13px;font-weight:500;line-height:20px}
      .jw-trigger svg{width:16px;height:16px;flex:none}.jw-trigger-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .jw-trigger:active{background:var(--dsw-alias-interactive-bg-hover)}
      @media(hover:hover){.jw-trigger:hover{background:var(--dsw-alias-interactive-bg-hover)}}
      .jw-trigger:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}
      @container(max-width:460px){.jw-trigger-label{display:none}}
      .jw-navigation{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px}.jw-first{padding:16px 0}.jw-first p{margin-bottom:10px}
      .jw-page { max-width:850px; height:100%; overflow:auto; scrollbar-gutter:stable; padding:20px clamp(16px,4vw,36px) 44px; }
      .jw-page .jw-card { border:0; border-radius:0; padding:8px 0; margin:10px 0; background:transparent; }
      .jw-page .jw-field { gap:6px; margin-block:14px; }
      .jw-page :is(textarea,input[type=search],input:not([type])) { padding:8px 11px; }
      .jw-page button.jw-main { background:var(--dsw-alias-label-primary); color:var(--dsw-alias-bg-base); border-color:transparent; font-weight:500; padding-inline:14px; }
      .jw-page button.jw-main:hover:not(:disabled) { opacity:.88; }
      .jw-page .jw-model-options { max-height:clamp(160px,31vh,330px); overflow:auto; border-block:1px solid var(--dsw-alias-border-l1); }
      .jw-page .jw-model-choice { display:flex; align-items:center; gap:9px; width:100%; min-height:36px; box-sizing:border-box; padding:6px 9px; text-align:start; border:0; border-radius:4px; cursor:pointer; }
      .jw-page .jw-model-choice:hover { background:var(--dsw-alias-interactive-bg-hover); }
      .jw-page .jw-model-choice>span { display:grid; gap:2px; min-width:0; }
      .jw-page .jw-model-choice strong { font-size:13px; font-weight:500; }
      .jw-page .jw-model-choice .jw-badge { margin-inline-start:auto; }
      .jw-page .jw-model-choice[data-selected=true] { background:var(--dsw-alias-bg-layer-2); }
      .jw-page .jw-team-selection { margin:14px 0 8px; display:grid; gap:7px; }
      .jw-page .jw-team-selection .jw-row button { padding:3px 7px; font-size:12px; }
      .jw-page.jw-picker-body { padding:12px; margin:0; width:100%; height:auto; overflow:visible; }
      .jw-picker-body .jw-model-options { max-height:min(190px,30vh); }
      .jw-page .jw-task-footer { display:flex; align-items:center; justify-content:flex-end; gap:10px; margin-top:16px; }
      .jw-page :is(details,summary) { max-width:100%; }
      @media(max-width:580px) { .jw-page { padding:12px 12px 32px; } }
    `
    const active = status => ['running','waiting','queued','starting'].includes(status)
    const stateKeys = {running:'运行中',waiting:'等待',completed:'已完成',done:'已完成',failed:'失败',stopped:'已停止',idle:'就绪',ready:'就绪'}
    const typeKeys = {usage:'用量',error:'错误',question:'提问',reply:'回复','tool-call':'工具调用','tool-result':'工具结果',file:'文件',adopt:'已采用','image-route':'图片接收方',output:'模型输出',completed:'已完成',running:'运行中',failed:'失败',stopped:'已停止',task:'本轮任务',join:'成员加入','external-question':'跨会话提问','external-sent':'协调板已发送','external-reply':'跨会话回复','question-error':'提问失败'}
    const caption = m => `${m.model} · ${m.provider}`
    const memberDraft = ({id,provider,model,role}) => ({id,provider,model,role:role || '',temporary:false})
    const fmt = n => n.toLocaleString()
    function usage(t,value,missing=0,calls=0) {
      if (value == null || (missing && missing === calls)) return t('未提供')
      return `${fmt(value)}${missing ? ` (${missing} ${t('次未提供')})` : ''}`
    }
    function button(text, click, props={}) { return h('button',{type:'button',onClick:click,...props},text) }
    function field(text, control) { return h('label',{className:'jw-field'},h('span',null,text),control) }
    function select(label,value,onChange,items,empty='') {
      return h('select',{'aria-label':label,value:value||'',onChange:e=>onChange(e.target.value)},h('option',{value:''},empty||label),...items.map(([v,l])=>h('option',{value:v,key:v},l)))
    }
    function check(text,value,onChange) { return h('label',{className:'jw-check'},h('input',{type:'checkbox',checked:value,onChange:e=>onChange(e.target.checked)}),text) }
    function short(value,max=75) { const s=String(value||''); return s.length>max ? s.slice(0,max)+'…' : s }
    function memberName(m) { return m.role ? `${m.role} · ${m.model}` : m.model }
    function modelKey(m) { return JSON.stringify([m.provider,m.model]) }
    function stamp() { return `m-${crypto.randomUUID().slice(0,12)}` }
    function useSnapshot(sessionId,t) {
      const [data,setData]=useState(null),[models,setModels]=useState(null),[error,setError]=useState(''),[revision,refresh]=React.useReducer(n=>n+1,0)
      useEffect(()=>{
        let disposed=false,timer,busy=false
        const controller=new AbortController()
        async function read(route) {
          const carrier=window.__DSH_TRANSPORT__?.fetch || window.fetch.bind(window)
          const res=await carrier(`api/joint-work/v1/${route}?sessionId=${encodeURIComponent(sessionId)}`,{signal:controller.signal,credentials:'same-origin',cache:'no-store'})
          if(!res.ok)throw Error([401,403].includes(res.status)?t('会话所有者权限不足'):`${t('无法读取')} (${res.status})`)
          return res.json()
        }
        let catalog
        async function load(){
          if(disposed||document.hidden||busy)return
          busy=true; clearTimeout(timer)
          try {
            const [state,list]=await Promise.all([read('snapshot'),catalog||read('models')]); catalog=list
            if(!disposed){setData(state);setModels(list);setError('')}
          } catch(e){if(!disposed)setError(e.message)}
          finally{busy=false;if(!disposed)timer=setTimeout(load,2300)}
        }
        void load();document.addEventListener('visibilitychange',load)
        return ()=>{disposed=true;controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',load)}
      },[sessionId,revision])
      return {data,models,error,refresh,setData}
    }
    const teamCopy = {
      '选择模型':'Select models', '完成':'Done', '给模型发消息':'Message models', '发送给所选模型':'Send to selected models', '输入消息，或粘贴截图':'Type a message or paste a screenshot',
      '搜索型号或服务商':'Search models or providers', '只看支持图片的型号':'Image-capable models only',
      '没有匹配的型号':'No matching models', '显示更多型号':'Show more models', '已选成员':'Selected members',
      '成员职责与默认看图模型':'Member roles and default image reader', '例如：编码、读图、审查':'For example, coding, image reading, or review',
      '再添加一位相同型号的成员':'Add another member with this model', '保存并写任务':'Save and compose task',
      '任务内容':'Task brief', '描述需要完成的工作，也可以在这里粘贴截图。':'Describe what you need. You can paste a screenshot here.',
      '本轮成员与分工':'Participants and assignments', '留空则独立回答共同问题':'Leave blank to answer the shared question independently',
      '添加图片':'Attach images', '选中的成员将同时开始。':'Selected members will start together.',
      '选择一项任务操作':'Choose a task action', '请写明希望临时成员检查的内容。':'Describe what the temporary member should check.',
      '汇总已有判断，并保留分歧。':'Summarize the findings and preserve disagreements.',
      '对方的回信将返回到本任务。':'Replies return to this task.', '已选型号':'Selected model',
      '更换型号':'Change model', '收起型号列表':'Hide model list', '无可用型号，请先在 DSH 设置中配置模型。':'Configure a model in DSH settings to begin.',
      '已选':'Selected', '尚未选择成员':'Select a member to begin', '本轮图片':'Images for this task',
      '当前对话模型也参与':'Include the current conversation model', '参与协作的模型':'Collaborating models', '默认看图型号':'Default image model',
      '协作回复':'Team replies', '给新成员的分工':'Assignment for the new member',
      '随本次消息使用':'Use for this message', '使用会话默认设置':'Use session default', '本次指定':'This message', '会话默认':'Session default',
      '回到对话框输入任务，粘贴截图后即可一起发送。':'Write the task in the conversation composer and paste a screenshot to send them together.',
      '选择模型加入进行中的任务':'Invite a model to an active task', '本次图片接收方':'Image recipient', '选择看图型号':'Choose an image model', '选择要协作的成员':'Choose collaborators', '成员职责':'Member roles'
    }
    function ModelChoices({models,t,selected,toggle,single=false}) {
      const [query,setQuery]=useState(''), [imageOnly,setImageOnly]=useState(false), [limit,setLimit]=useState(6)
      const terms=query.trim().toLowerCase().split(/\s+/)
      const matches=models.filter(m=>{
        const label=`${m.name||''} ${m.model} ${m.provider}`.toLowerCase()
        return (!imageOnly || m.vision) && terms.every(term=>label.includes(term))
      })
      return h('div',{className:'jw-model-picker'},
        h('input',{type:'search',className:'jw-wide','aria-label':t('搜索型号或服务商'),placeholder:t('搜索型号或服务商'),value:query,onChange:e=>{setQuery(e.target.value);setLimit(6)}}),
        check(t('只看支持图片的型号'),imageOnly,on=>{setImageOnly(on);setLimit(6)}),
        h('div',{className:'jw-model-options'},matches.slice(0,limit).map(m=>{
          const key=modelKey(m), checked=selected.includes(key)
          return h('label',{key,className:'jw-model-choice','data-selected':checked},
            h('input',{type:single?'radio':'checkbox',checked,onChange:()=>toggle(m)}),
            h('span',null,h('strong',null,m.model),h('small',null,m.provider)),
            m.vision&&h('small', {className:'jw-badge'},t('支持图片')))
        })),
        !matches.length&&h('p',{className:'jw-sub',role:'status'},t(models.length?'没有匹配的型号':'无可用型号，请先在 DSH 设置中配置模型。')),
        matches.length>limit&&button(t('显示更多型号'),()=>setLimit(limit+6),{className:'jw-link'}))
    }
    function Team({s,t,models,run,busy,close}) {
      const roster=()=>s.members.filter(m=>!m.temporary).map(memberDraft)
      const savedVision = s.defaultVisionRoute || s.members.find(m => m.id===s.defaultVision)
      const savedKey = savedVision ? modelKey(savedVision) : ''
      const [members,setMembers]=useState(roster),[vision,setVision]=useState(savedKey)
      const [includeCurrent,setIncludeCurrent]=useState(s.includeCurrent !== false)
      const signature = JSON.stringify([roster(),s.includeCurrent !== false,savedKey])
      const baseline=useRef(signature)
      const stale=baseline.current!==signature
      const visual=models.filter(m=>m.vision===true)
      const remove=id=>setMembers(old=>old.filter(m=>m.id!==id))
      const add=m=>setMembers(old=>[...old,memberDraft({...m,id:stamp(),role:''})])
      const toggle=m=>{
        const same=members.filter(x=>modelKey(x)===modelKey(m))
        if(!same.length) return add(m)
        setMembers(old=>old.filter(x=>modelKey(x)!==modelKey(m)))
      }
      return h('section',{className:'jw-card','aria-label':t('选择模型')},h('fieldset',{disabled:busy},
        check(t('当前对话模型也参与'),includeCurrent,setIncludeCurrent),
        h('p',null,t('参与协作的模型')),h(ModelChoices,{models,t,selected:members.map(modelKey),toggle}),
        members.length>0&&h('details',{className:'jw-forms'},h('summary',null,t('成员职责')),
          members.map(m=>h('div',{key:m.id},field(`${caption(m)} · ${t('职责')}`,h('input',{value:m.role,placeholder:t('例如：编码、读图、审查'),onChange:e=>setMembers(members.map(x=>x.id===m.id?{...x,role:e.target.value}:x))})),button(t('再添加一位相同型号的成员'),()=>add(m),{className:'jw-link'}),button(t('移除'),()=>remove(m.id),{'aria-label':`${t('移除')} ${caption(m)}`})))),
        field(t('默认看图型号'),select(t('默认看图型号'),vision,setVision,visual.map(m=>[modelKey(m),caption(m)]),t('未选择'))),
        stale&&h('p',{role:'alert',className:'jw-error'},t('已有其他页面更新了阵容，请重新打开编辑器。')),
        h('div',{className:'jw-task-footer'},h('small',{'aria-live':'polite'},`${t('已选')} ${members.length+Number(includeCurrent)}`),button(t('完成'),async()=>{
          const selected = visual.find(m=>modelKey(m)===vision)
          const defaultVisionRoute = selected ? {provider:selected.provider,model:selected.model} : null
          if(await run({action:'configure',members,includeCurrent,defaultVisionRoute,chatEnabled:true})) close()
        },{className:'jw-main',disabled:stale||Boolean(vision&&!visual.some(m=>modelKey(m)===vision))||(!includeCurrent&&!members.length)}))))
    }
    function TaskActions({s,t,models,run,busy,joinOnly=false}) {
      const [chosen,setChosen]=useState(''),[act,setAct]=useState(joinOnly?'join':''),[pick,setPick]=useState(''),[review,setReview]=useState(''),[summarizer,setSummarizer]=useState(''),[to,setTo]=useState(''),[text,setText]=useState(''),[mode,setMode]=useState('joint'),[participants,setParticipants]=useState(null)
      const task=s.tasks.find(x=>x.id===chosen)||s.tasks[s.tasks.length-1],member=models.find(m=>modelKey(m)===pick)
      const members=s.members.filter(m=>Object.hasOwn(task?.assignments||{},m.id))
      const routes=members.map(m=>[m.id,`${memberName(m)} · ${m.provider}`]);const ids=(participants??members.map(m=>m.id)).filter(id=>members.some(m=>m.id===id))
      if(!task)return null
      return h('section',{className:'jw-card'},h('fieldset',{disabled:busy},field(t('选择任务'),select(t('选择任务'),task.id,id=>{setChosen(id);setParticipants(null);setSummarizer('')},s.tasks.map(x=>[x.id,short(x.prompt,65)||x.id]))),
        !joinOnly&&h('div',{className:'jw-tabs jw-row','aria-label':t('选择一项任务操作')},...Object.entries({join:'临时加人',summary:'汇总结论',board:'协调板'}).map(([key,label])=>button(t(label),()=>setAct(act===key?'':key),{key,'aria-expanded':act===key,'aria-pressed':act===key}))),
        act==='join'&&h(React.Fragment,null,member?h('div',{className:'jw-head'},h('b',null,caption(member)),button(t('更换型号'),()=>setPick(''))):h(ModelChoices,{single:true,models,t,selected:[],toggle:m=>setPick(modelKey(m))}),field(t('给新成员的分工'),h('textarea',{value:review,placeholder:t('输入成员的具体任务'),onChange:e=>setReview(e.target.value)})),button(t('加入当前任务'),async()=>{if(await run({action:'join',member:{id:stamp(),provider:member.provider,model:member.model,role:t('临时'),temporary:true},task:review,taskId:task.id}))setReview('')},{className:'jw-main',disabled:!member||!review.trim()})),
        act==='summary'&&h(React.Fragment,null,field(t('选择成员'),select(t('选择成员'),summarizer,setSummarizer,routes)),button(t('汇总结论'),()=>run({action:'summary',memberId:summarizer,taskId:task.id}),{disabled:!members.some(m=>m.id===summarizer)})),
        act==='board'&&h(React.Fragment,null,field(t('发送方式'),select(t('发送方式'),mode,k=>setMode(k||'joint'),[['joint',t('共同提问 · 发送一次')],['separate',t('分别提问')]])),h('div',{className:'jw-sub'},t('参与成员')),h('div',{className:'jw-row'},...members.map(m=>h('span',{key:m.id},check(memberName(m),ids.includes(m.id),on=>setParticipants(on?[...ids,m.id]:ids.filter(x=>x!==m.id)))))),field(t('目标会话全名或 ID'),h('input',{value:to,onChange:e=>setTo(e.target.value)})),field(t('问题'),h('textarea',{value:text,onChange:e=>setText(e.target.value)})),button(t('发送提问'),async()=>{if(await run({action:'board',participants:ids,mode,to:to.trim(),text:text.trim(),taskId:task.id}))setText('')},{disabled:!ids.length||!to.trim()||!text.trim()}))))
    }
    const ledgerCopy = {'成员动态':'Member activity','近期结论':'Latest findings','完整工作记录':'Full work log','近期任务':'Latest task','成员用量':'Usage by member'}
    const ledgerStyles = `
      .jw-ledger{display:grid;gap:20px;padding:8px 0 18px;min-width:0}
      .jw-ledger .jl-section{min-width:0}.jw-ledger .jl-heading{display:flex;gap:8px;align-items:baseline;justify-content:space-between;flex-wrap:wrap;margin-bottom:7px}
      .jw-ledger .jl-task{font-size:17px;line-height:1.45;font-weight:600;margin:0}.jw-ledger .jl-scope{display:flex;gap:8px;flex-wrap:wrap}.jw-ledger .jl-scope select{max-width:min(100%,280px);font-size:12px}
      .jw-ledger .jl-member,.jw-ledger .jl-result{border-top:1px solid var(--dsw-alias-border-l1);padding:9px 0}.jw-ledger .jl-memberhead{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.jw-ledger .jl-memberhead strong{font-size:13px}.jw-ledger .jl-memberhead small{margin-inline-start:auto}
      .jw-ledger .jl-assignment{font-size:13px;line-height:1.5}.jw-ledger .jl-state{font-size:12px;color:var(--dsw-alias-label-secondary)}.jw-ledger .jl-state[data-state=running]{color:var(--dsw-alias-brand-primary)}.jw-ledger .jl-state[data-state=waiting]{color:var(--dsw-alias-state-warn-primary)}.jw-ledger .jl-state[data-state=failed]{color:var(--dsw-alias-state-error-primary)}
      .jw-ledger .jl-fold{border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px}.jw-ledger .jl-fold>summary{font-weight:600}.jw-ledger .jl-usage{display:inline-flex;gap:10px;flex-wrap:wrap;font:inherit;font-size:12px;font-variant-numeric:tabular-nums}.jw-ledger .jl-subrow{display:flex;align-items:baseline;gap:12px;justify-content:space-between;flex-wrap:wrap;margin:8px 0}.jw-ledger .jl-result pre{line-height:1.55}.jw-ledger .jl-eventbody{margin:6px 0 5px 12px}.jw-ledger summary{overflow-wrap:anywhere}
    `
    function UsageLine({value,t}) {
      if(!value||!value.calls)return h('small',null,t('未执行'))
      return h('span',{className:'jl-usage'},h('span',null,t('输入'),' ',usage(t,value.input,value.missingInput,value.calls)),h('span',null,t('输出'),' ',usage(t,value.output,value.missingOutput,value.calls)),h('small',null,fmt(value.calls),' ',t('次调用')))
    }
    function Ledger({s,t,run,busy}) {
      const [mf,setMf]=useState(''),[tf,setTf]=useState(''),[limit,setLimit]=useState(80)
      const [showLog,setShowLog]=useState(false)
      const members=new Map([...s.tasks.flatMap(task=>task.roster||[]),...s.members].map(m=>[m.id,m])),name=id=>members.get(id)?memberName(members.get(id)):String(id||'')
      const actors=x=>Array.isArray(x)?x:x?[x]:[]
      const ev=s.events.filter(e=>(!tf||tf===e.taskId)&&(!mf||[...actors(e.from),...actors(e.to),...actors(e.memberIds)].includes(mf)))
      const displayed=ev.slice(-limit)
      const historical=[...new Set([...members.keys(),...s.events.filter(e=>e.type==='usage').map(e=>e.from).filter(Boolean)])]
      const summary=e=>e.type==='usage'?`${t('输入')} ${usage(t,e.input)} · ${t('输出')} ${usage(t,e.output)}`:short(e.text||e.tool||e.path||'',110)
      const currentIds = new Set(s.members.map(m => m.id))
      const selectedTask=s.tasks.find(task=>task.id===tf)
      const matchingTasks=s.tasks.filter(task=>!mf||Object.hasOwn(task.assignments||{},mf))
      const focus=selectedTask||matchingTasks.at(-1)
      const taskEvents=new Map()
      for(const e of s.events) if(e.taskId===focus?.id && ['running','completed','failed','stopped'].includes(e.type)) taskEvents.set(e.from,e)
      const shownMembers=[...members.values()].filter(m=>(!mf||m.id===mf)&&(!selectedTask||Object.hasOwn(selectedTask.assignments||{},m.id)))
      const memberRows=shownMembers.map(member=>{
        const live=currentIds.has(member.id) && (!selectedTask || selectedTask.id===member.taskId)
        const status=live?member.status:taskEvents.get(member.id)?.type
        const state=stateKeys[status] || (currentIds.has(member.id)?'就绪':'先前成员')
        const waiting=live?actors(member.waitingFor).map(name):[]
        const assignment=selectedTask?.assignments?.[member.id]||member.task
        return h('article',{className:'jl-member',key:member.id},
          h('div',{className:'jl-memberhead'},h('strong',null,memberName(member)),h('span',{className:'jl-state','data-state':status},t(state),waiting.length?' → '+waiting.join(', '):''),h('small',null,member.provider,' · ',t(member.temporary?'临时':'常驻'),member.exited?' · '+t('成员已退出'):''),
            live&&active(status)&&button(t('停止'),()=>run({action:'stop',memberId:member.id}),{disabled:busy})),
          assignment && h('details',{className:'jl-assignment'},h('summary',null,short(assignment,90)),h('pre',null,assignment)))
      })
      const latest=new Map()
      for(const e of ev) if(e.text && ['completed','failed','stopped'].includes(e.type)) {
        const key=JSON.stringify([e.taskId,e.from]); latest.delete(key); latest.set(key,e)
      }
      const outcomes=[...latest.values()].slice(-4).reverse()
      function eventRow(e){
          const title=typeKeys[e.type]?t(typeKeys[e.type]):e.type
          const detail=Object.entries(e).filter(([k,v])=>!['id','time','type','text','from','to','ref','taskId','input','output'].includes(k)&&v!=null)
           const senders = (e.type==='external-reply'?actors(e.from):e.memberIds || actors(e.from)).map(name).join(', ')
          const path = [senders,actors(e.to).map(name).join(', ')].filter(Boolean).join(' → ')
          const task = s.tasks.find(row => row.id === e.taskId)
          const visual = task?.visionMemberId === e.from && task.attachments?.length && ['output','completed','reply'].includes(e.type)
          const related = e.ref && s.events.find(row => row.id === e.ref || (row.ref === e.ref && row.id !== e.id && ['question','external-question'].includes(row.type)))
           return h('li',{className:'jw-event',key:e.id},h('details',null,
            h('summary',null,h('span',{className:'jw-badge'},title),' ',path,' ',summary(e),' ',h('small',null,new Date(e.time).toLocaleTimeString())),
            e.text && h('pre',null,e.text),
            Boolean(visual) && h('div',null,h('b',null,t('视觉观察'),' · ',caption(task.visionRoute)),h('p',null,t('所读原图'),' ',task.attachments.map(a=>`${a.name||t('图片')} · ${a.attachmentId}`).join(', '))),
            related && h('blockquote',null,t('关联记录'),' · ',name(related.from),h('pre',null,related.text)),
            h('small',null,[e.id,e.taskId,e.ref&&`${t('关联记录')} ${e.ref}`].filter(Boolean).join(' · ')),
            ...detail.map(([k,v])=>h('pre',{key:k},`${k}  ${typeof v==='object'?JSON.stringify(v,null,2):v}`))))
      }
      const usageRow=(label,value,key=label)=>h('div',{className:'jl-subrow',key},h('span',null,label),h(UsageLine,{value,t}))
      return h('div',{className:'jw-ledger'},h('style',null,ledgerStyles),
        h('div',{className:'jl-scope'},select(t('按任务筛选'),tf,setTf,s.tasks.map(task=>[task.id,short(task.prompt)||task.id]),t('全部任务')),select(t('按成员筛选'),mf,setMf,historical.map(k=>[k,k==='@session'?t('主会话'):name(k)]),t('全部成员'))),
        focus&&h('section',{className:'jl-section'},h('small',null,t(selectedTask?'本轮任务':'近期任务')),h('details',null,h('summary',{className:'jl-task'},short(focus.prompt,130)),h('pre',null,focus.prompt))),
        memberRows.length>0&&h('section',{className:'jl-section'},h('div',{className:'jl-heading'},h('h3',null,t('成员动态')),h('small',null,memberRows.length)),memberRows),
        outcomes.length>0&&h('section',{className:'jl-section'},h('div',{className:'jl-heading'},h('h3',null,t('近期结论'))),outcomes.map(e=>h('article',{className:'jl-result',key:e.id},h('div',{className:'jl-memberhead'},h('strong',null,name(e.from)),h('span',{className:'jl-state','data-state':e.type},t(typeKeys[e.type])),h('small',null,new Date(e.time).toLocaleTimeString())),h('details',null,h('summary',null,short(e.text,140)),h('pre',null,e.text))))),
        h('details',{className:'jl-fold',onToggle:e=>setShowLog(e.currentTarget.open)},h('summary',null,t('完整工作记录'),' · ',fmt(ev.length)),
          showLog&&h(React.Fragment,null,ev.length>limit&&button(t('载入更多'),()=>setLimit(limit+80)),!ev.length&&h('p',{className:'jw-sub'},t('没有工作记录')),h('ol',{className:'jw-list'},displayed.map(eventRow)))),
        h('details',{className:'jl-fold'},h('summary',null,t('会话用量'),' · ',fmt(s.usage?.total?.calls||0),' ',t('次调用')),
          s.usage?.primaryAvailable===false&&h('p',{className:'jw-sub'},t('主会话用量暂无法读取，当前合计仅含协作成员。')),
          usageRow(t('合计'),s.usage?.total),s.usage?.collaboration&&usageRow(t('成员小计'),s.usage.collaboration),s.usage?.primaryAvailable&&usageRow(t('主会话'),s.usage.primary),
          !!s.usage?.byModel?.length&&h('details',null,h('summary',null,t('按型号累计')),s.usage.byModel.map(m=>usageRow(caption(m),m,modelKey(m)))),
          historical.some(id=>s.usage?.byMember?.[id])&&h('details',null,h('summary',null,t('成员用量')),historical.filter(id=>s.usage?.byMember?.[id]).map(id=>usageRow(name(id),s.usage.byMember[id],id)))))
    }
    Object.assign(en,{'消息已发送':'Message sent','已保存所选模型':'Model selection saved','先点输入框旁的「协作模型」，选择要一起工作的模型。':'Choose your models using Team models beside the chat input.', '给这些模型发消息':'Message these models','查看进展':'View progress','加人、汇总或联系其他会话':'Invite, summarize, or contact another session'})
    function Surface({sessionId,t,execute,onBack}) {
      const {data:s,models,error,refresh,setData}=useSnapshot(sessionId,t)
      const [working,setWorking]=useState(false),[feedback,setFeedback]=useState(null);const lock=useRef(false)
      async function run(args,attachments){
        if(lock.current)return false
        lock.current=true;setWorking(true);setFeedback(null)
        try {
          const result=await execute(sessionId,args,attachments?await attachments():[])
          if(result?.sessionId===sessionId) setData(result)
          setFeedback({ok:true,text:t(args.action==='start'?'消息已发送':args.action==='configure'?'已保存所选模型':'已提交')})
          refresh()
          return true
        }
        catch(e){setFeedback({ok:false,text:e.message});return false}
        finally{setWorking(false);lock.current=false}
      }
      const props={s,t,models,run,busy:working}
      const notices=h(React.Fragment,null,
        (working||(!s&&!error))&&h('progress',{'aria-label':t(working?'执行中…':'读取中…')}),
        error&&h('div',{className:'jw-error',role:'alert'},error,' ',button(t('重试'),refresh)),
        feedback&&h('p',{role:feedback.ok?'status':'alert',className:feedback.ok?'jw-sub jw-notice':'jw-error'},feedback.text))
      const activeTasks = s?.tasks.filter(task=>s.members.some(member=>member.taskId===task.id&&active(member.status)))||[]
      if(onBack) return h('div',{className:'jw-ui jw-page jw-picker-body'},h('style',null,css),h('h3',null,t('选择模型')),notices,
        activeTasks.length>0&&models&&h('details',{className:'jw-forms'},h('summary',null,t('选择模型加入进行中的任务')),h(TaskActions,{...props,s:{...s,tasks:activeTasks},joinOnly:true})),
        s&&models&&h(Team,{...props,close:onBack}))
      const hasMembers = s?.members.some(member=>!member.temporary)
      const hasTasks = Boolean(s?.tasks.length)
      return h('div',{className:'jw-ui jw-page'},h('style',null,css),notices,
        s&&!hasTasks&&h('p',{className:'jw-sub'},t(hasMembers||s.chatEnabled?'回到对话框输入任务，粘贴截图后即可一起发送。':'先点输入框旁的「协作模型」，选择要一起工作的模型。')),
        hasTasks&&h(React.Fragment,null,h(Ledger,props),h('details',{className:'jw-forms'},
          h('summary',null,t('加人、汇总或联系其他会话')),h(TaskActions,props))))
    }
    return {inject:['slots','locale','sessions','conversation','remote','remote:commands'],apply(ctx){
      ctx.effect(()=>ctx.locale.register(id,buildDictionaries()));const tr=ctx.locale.bind(id)
      async function execute(sessionId,args,attachments){
        const r=await ctx.remote.commands.execute(sessionId,'/joint '+JSON.stringify(args),attachments)
        if(!r.ok)throw Error(r.error?.message||tr('操作失败'))
        if(r.value?.result?.kind!=='success')throw Error(r.value?.result?.text||tr('操作失败'))
        return JSON.parse(r.value.result.text)
      }
      function View({sessionId,t,useSession}){const child=useSession(x=>Boolean(x.subagent));return child?null:h(Surface,{key:sessionId,sessionId,t,execute})}
      function MemberReply({reply,labels}) {
        const [open,setOpen]=useState(false)
        const workspace=ctx.get('uiWorkspace')
        const state=reply.status==='failed'?'error':reply.status==='stopped'?'idle':'done'
        const status=reply.reason==='observation'?'视觉观察':stateKeys[reply.status] || '回复'
        return h('div',{style:open?{flexBasis:'100%',minWidth:0}:undefined},
          h(DisclosureRow,{title:[reply.model,tr(status)].filter(Boolean).join(' · '),
            open,expandable:true,expandOnRowClick:true,onToggle:()=>setOpen(value=>!value),icon:h(StateDot,{state})},
            h(MarkdownText,{text:reply.text || '',labels}),
            reply.childId && workspace && h(Button,{variant:'ghost',onClick:()=>workspace.openSession(ctx.sessions.subagentAddress(reply.childId)||reply.childId)},tr('打开成员对话'))))
      }
      function ReplyGroup({node}) {
        const labels={code:{copyLabel:tr('复制'),copiedLabel:tr('已复制')},footnotes:tr('脚注')}
        const text=node.outcome?.text
        if (!text) return null
        let payload
        try { payload=JSON.parse(text) } catch { /* Earlier versions stored a text receipt. */ }
        if (payload?.format!=='joint-replies/1' || !Array.isArray(payload.replies)) {
          return h('div',{role:node.outcome.kind==='error'?'alert':undefined},h(MarkdownText,{text,labels}))
        }
        return h('section',{'aria-label':tr('协作回复'),style:{display:'flex',alignItems:'baseline',flexWrap:'wrap',columnGap:'1em'}},
          payload.replies.map(reply=>h(MemberReply,{key:reply.id,reply,labels})))
      }
      function VisionDraft({sessionId,t,input}) {
        const {data,models,error,setData,refresh}=useSnapshot(sessionId,t)
        const [saving,setSaving]=useState(false),[issue,setIssue]=useState('')
        const preview = data?.imagePreview
        const latest = useRef(null), armed = useRef(null)
        const attachmentKey = JSON.stringify(input.attachmentIds)
        React.useLayoutEffect(()=>{
          latest.current = !saving && !issue && !error && data?.chatEnabled && !preview?.error && preview?.routes?.length ? preview : null
          return ()=>{latest.current=null}
        },[saving,issue,error,data,preview])
        React.useLayoutEffect(()=>{
          if(!data?.chatEnabled || input.phase!=='plain' || input.draft.trimStart().startsWith('/') || armed.current===attachmentKey)return
          const scope=ctx.sessions.scope(sessionId)
          if(!scope)return
          const facade=ctx.conversation.input.for(scope)
          let lastSubmission
          const claim={name:'joint-send',token:'/joint-send ',hint:t('本轮任务'),attachments:true,
            async submit(prompt,sessionScope,attachments){
              const shown=latest.current
              if(!shown || ctx.sessions.sessionOf(sessionScope)?.sessionId!==sessionId)return {kind:'error',text:t('请选择看图成员')}
              const payload={prompt,preview:{routes:shown.routes,fallback:shown.fallback??null}}
              const signature=JSON.stringify(payload)+JSON.stringify(facade.state.getSnapshot().attachmentIds)
              if(lastSubmission?.signature!==signature) lastSubmission={signature,id:crypto.randomUUID()}
              const result=await ctx.remote.commands.execute(sessionId,'/joint-send '+JSON.stringify({...payload,requestId:lastSubmission.id}),attachments)
              return result.ok ? result.value?.result??{kind:'error',text:t('操作失败')} : {kind:'error',text:result.error?.message||t('操作失败')}
            }}
          if(facade.beginCommand(claim,{draftRev:input.draftRev,start:0,end:0}))armed.current=attachmentKey
        },[sessionId,attachmentKey,input.draft,input.draftRev,input.phase,data?.chatEnabled,t])
        if (error || issue) return h('p',{className:'jw-error',role:'alert'},error||issue,' ',button(t('重试'),()=>{setIssue('');refresh()}))
        if (!data || !models || !data.chatEnabled) return null
        const available=models.filter(m=>m.vision===true)
        async function change(key) {
          const choice=available.find(m=>modelKey(m)===key)
          setSaving(true);setIssue('')
          try {
            const updated=await execute(sessionId,{action:'nextVision',route:choice?{provider:choice.provider,model:choice.model}:null},[])
            setData(updated);refresh()
          }catch(e){setIssue(e.message)}finally{setSaving(false)}
        }
        return h('fieldset',{className:'jw-ui jw-draft-vision',disabled:saving,style:{border:0,margin:0,padding:'3px 8px'}},
          h('div',{className:'jw-row'},h('small',{role:'status'},`${t('本次图片接收方')} · ${preview?.error||preview?.routes?.map(caption).join('、')||t('未选择')}`),
            select(t('随本次消息使用'),data.nextVisionRoute?modelKey(data.nextVisionRoute):'',change,available.map(m=>[modelKey(m),caption(m)]),t('使用会话默认设置'))))
      }
      function Activity({sessionId,t}) {
        const [members,setMembers]=useState([])
        useEffect(()=>{
          const controller=new AbortController()
          let timer
          async function refresh() {
            try {
              if (!document.hidden) {
                const fetcher=window.__DSH_TRANSPORT__?.fetch || window.fetch.bind(window)
                const response=await fetcher(`api/joint-work/v1/activity?sessionId=${encodeURIComponent(sessionId)}`,{signal:controller.signal,cache:'no-store'})
                if(response.ok && !controller.signal.aborted)setMembers(await response.json())
              }
            } catch { if(!controller.signal.aborted)setMembers([]) }
            finally { if(!controller.signal.aborted)timer=setTimeout(refresh,1500) }
          }
          void refresh()
          return ()=>{controller.abort();clearTimeout(timer)}
        },[sessionId])
        return members.length?h('small',{role:'status'},members.map(m=>`${m.model} · ${t(stateKeys[m.status])}`).join('　')):null
      }
      function DraftDock({sessionId,t,useInput,useSession}) {
        const input=useInput(s=>s)
        const child=useSession(s=>Boolean(s.subagent))
        if(child)return null
        return h(React.Fragment,null,h(Activity,{sessionId,t,key:sessionId}),input.attachmentIds?.length?h(VisionDraft,{key:sessionId+'-image',sessionId,t,input}):null)
      }
      const popupCss = `.jw-anchor-popup{position:fixed;z-index:1000;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-md,10px);box-shadow:var(--dsw-shadow-lg,0 4px 20px var(--dsw-alias-border-l2));outline:none}.jw-trigger[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover)}`
      function Entry({sessionId,t,useSession,useDocumentPortal}){
        const child=useSession(x=>Boolean(x.subagent))
        const Portal=useDocumentPortal(), anchor=useRef(null), panel=useRef(null)
        const [owner,setOwner]=useState(null), popupId=React.useId(), open=owner===sessionId&&!!sessionId&&!child
        const close=React.useCallback((restore=true)=>{
          setOwner(null)
          if(restore) anchor.current?.focus({preventScroll:true})
        },[])
        React.useLayoutEffect(()=>{
          if(!open || !panel.current || !anchor.current)return
          const el=panel.current, trigger=anchor.current, doc=trigger.ownerDocument, win=doc.defaultView
          if(!win)return
          const viewport=win.visualViewport
          function position(){
            const r=trigger.getBoundingClientRect(), pad=8, gap=6
            const x=viewport?.offsetLeft??0, y=viewport?.offsetTop??0
            const width=viewport?.width??doc.documentElement.clientWidth, height=viewport?.height??doc.documentElement.clientHeight
            const size=Math.min(364,Math.max(1,width-2*pad)), left=Math.max(x+pad,Math.min(r.left,x+width-pad-size))
            const above=r.top-gap-(y+pad), below=y+height-pad-r.bottom-gap
            const up=above>=160||above>=below
            Object.assign(el.style,{left:left+'px',width:size+'px',maxHeight:Math.max(1,Math.min(440,up?above:below))+'px',top:(up?r.top-gap:r.bottom+gap)+'px',transform:up?'translateY(-100%)':'none'})
          }
          function outside(e){if(!el.contains(e.target)&&!trigger.contains(e.target))close(false)}
          function key(e){if(e.key==='Escape'&&!e.isComposing&&!e.defaultPrevented){e.preventDefault();e.stopPropagation();close()}}
          position();el.focus({preventScroll:true})
          const resize=win.ResizeObserver?new win.ResizeObserver(position):null
          resize?.observe(trigger)
          win.addEventListener('resize',position);doc.addEventListener('scroll',position,true)
          viewport?.addEventListener('resize',position);viewport?.addEventListener('scroll',position)
          doc.addEventListener('pointerdown',outside,true);doc.addEventListener('focusin',outside,true);doc.addEventListener('keydown',key)
          return ()=>{resize?.disconnect();win.removeEventListener('resize',position);doc.removeEventListener('scroll',position,true);viewport?.removeEventListener('resize',position);viewport?.removeEventListener('scroll',position);doc.removeEventListener('pointerdown',outside,true);doc.removeEventListener('focusin',outside,true);doc.removeEventListener('keydown',key)}
        },[open,close])
        useEffect(()=>()=>setOwner(null),[sessionId])
        if(child)return null
        const label = t('协作模型')
        const glyph = h('svg',{viewBox:'0 0 24 24','aria-hidden':true,fill:'none',stroke:'currentColor',strokeWidth:1.95,strokeLinecap:'round',strokeLinejoin:'round'},
          h('circle',{cx:9,cy:8,r:3}),h('path',{d:'M3 20v-2a6 6 0 0 1 12 0v2 M16 5a3 3 0 0 1 0 6 M18 14a5 5 0 0 1 3 4v2'}))
        return h(React.Fragment,null,h('style',null,css+popupCss),
          button(h(React.Fragment,null,glyph,h('span',{className:'jw-trigger-label'},label)),()=>open?close():setOwner(sessionId), {
            ref:anchor,className:'jw-trigger',title:label,'aria-label':label,'aria-haspopup':'dialog','aria-expanded':open,'aria-controls':open?popupId:undefined,
            onKeyDown:e=>{if(e.key==='ArrowDown'&&!open){e.preventDefault();setOwner(sessionId)}},
          }),open&&h(Portal,null,h('section',{className:'jw-anchor-popup',id:popupId,tabIndex:-1,role:'dialog','aria-label':label,ref:panel},
            h(Surface,{key:sessionId,sessionId,t,execute,compact:true,onBack:close}))))
      }
      ctx.slots.inject('conversation.view',()=>ctx.slots.register({name:'conversation.view',id,order:20,label:()=>tr('协作空间'),locale:id},View))
      ctx.slots.inject('conversation.chat.commandview',()=>ctx.slots.register({name:'conversation.chat.commandview',key:'joint-result'},ReplyGroup))
      ctx.slots.inject('conversation.input.left',()=>ctx.slots.register({name:'conversation.input.left',id,order:15,label:()=>tr('协作模型'),locale:id},Entry))
      ctx.slots.inject('conversation.input.dock',()=>ctx.slots.register({name:'conversation.input.dock',id,order:15,locale:id},DraftDock))
    }}
  }
})
