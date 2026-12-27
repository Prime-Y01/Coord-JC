import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

test('session picker toggles its anchored portal and preserves focus on outside interaction', () => {
  const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let plugin, owner=null, index=0, effect
  const refs=[], listeners=new Map(), slots=new Map()
  vm.runInNewContext(source,{window:{__ModuleLoader__:{load:module=>{plugin=module}}}})
  const React = {
    createElement:(type,props,...children)=>({type,props,children}), Fragment:Symbol(),
    useId:()=>'test-popup', useCallback:fn=>fn, useState:()=>[owner,v=>{owner=v}],
    useEffect:()=>{}, useLayoutEffect:fn=>{effect=fn}, useRef:()=>refs[index++]??(refs[index-1]={current:null}),
  }
  const t=key=>key, Portal=()=>{}
  plugin.factory(()=>React).apply({locale:{register:()=>()=>{},bind:()=>t},effect:fn=>fn(),
    slots:{inject:(_,fn)=>fn(),register:(config,component)=>slots.set(config.name,component)}})
  const render=()=>{index=0;return slots.get('conversation.input.left')({sessionId:'s1',t,useSession:read=>read({subagent:null}),useDocumentPortal:()=>Portal})}
  const win=new EventTarget(), doc={defaultView:win,documentElement:{clientWidth:360,clientHeight:640},addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)}
  let focus
  const anchor={ownerDocument:doc,contains:n=>n===anchor,focus:()=>{focus='button'},getBoundingClientRect:()=>({left:290,top:590,bottom:618})}
  const popup={style:{},contains:n=>n===popup,focus:()=>{focus='panel'}}
  let view=render(), trigger=view.children[1]
  assert.equal(trigger.props['aria-expanded'],false)
  trigger.props.ref.current=anchor; trigger.props.onClick();view=render();trigger=view.children[1]
  const portal=view.children[2], panel=portal.children[0]
  assert.equal(portal.type,Portal);assert.equal(panel.children[0].props.sessionId,'s1');assert.equal(panel.children[0].props.compact,true)
  assert.equal(trigger.props['aria-controls'],panel.props.id);panel.props.ref.current=popup
  const release=effect();assert.equal(focus,'panel');assert.equal(popup.style.left,'8px');assert.equal(popup.style.top,'584px');assert.equal(popup.style.width,'344px');assert.equal(popup.style.transform,'translateY(-100%)')
  listeners.get('keydown')({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(owner,null);assert.equal(focus,'button');release();assert.equal(listeners.size,0)
  trigger=render().children[1];trigger.props.onKeyDown({key:'ArrowDown',preventDefault(){}});trigger=render().children[1];const stop=effect()
  listeners.get('pointerdown')({target:{}});assert.equal(owner,null);assert.equal(focus,'panel');stop()
  trigger=render().children[1];trigger.props.onClick();trigger=render().children[1];trigger.props.onClick();assert.equal(owner,null)
  assert.equal(slots.has('main'),false);assert.ok(slots.has('conversation.view'))
})
