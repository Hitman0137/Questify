import assert from 'node:assert/strict'
import test from 'node:test'
import { createSceneStateMachine } from '../game/state/sceneStateMachine.js'

test('sceneStateMachine handles valid transitions including special-question and hooks', () => {
  const events = []
  const sm = createSceneStateMachine('boot', {
    boot: { onExit: ({ to }) => events.push(`exit:boot->${to}`) },
    'world-map': { onEnter: ({ from }) => events.push(`enter:world-map<-${from}`) },
  })

  assert.equal(sm.transition('world-map').ok, true)
  assert.equal(sm.transition('battle').ok, true)
  assert.equal(sm.transition('special-question').ok, true)
  assert.equal(sm.transition('battle').ok, true)
  assert.equal(sm.transition('result').ok, true)
  assert.equal(sm.transition('world-map').ok, true)
  assert.equal(sm.transition('boss').ok, true)
  assert.equal(sm.transition('special-question').ok, true)
  assert.equal(sm.transition('boss').ok, true)
  assert.deepEqual(events, ['exit:boot->world-map', 'enter:world-map<-boot', 'enter:world-map<-result'])
})

test('sceneStateMachine rejects invalid transitions such as world-map -> special-question', () => {
  const sm = createSceneStateMachine('world-map')
  const res = sm.transition('special-question')
  assert.equal(res.ok, false)
  assert.equal(sm.state, 'world-map')
  assert.equal(sm.transition('boot').ok, false)
  assert.equal(sm.transition('nonexistent').ok, false)
})
