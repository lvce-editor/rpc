/* eslint-disable n/no-unsupported-features/es-syntax */
import { afterEach, beforeEach, expect, test } from '@jest/globals'
import { create } from '../src/parts/WebWorkerRpcClientSmall/WebWorkerRpcClientSmall.ts'

interface MockGlobal {
  addEventListener?: EventTarget['addEventListener']
  postMessage?: (message: unknown) => void
}

const global = globalThis as unknown as MockGlobal
let target: EventTarget
let posted: unknown[]
let onPost: () => void = () => {}

const dispatch = (data: unknown): void => {
  target.dispatchEvent(new MessageEvent('message', { data }))
}

beforeEach(() => {
  target = new EventTarget()
  posted = []
  global.addEventListener = target.addEventListener.bind(target)
  global.postMessage = (message: unknown): void => {
    posted.push(message)
    onPost()
  }
})

afterEach(() => {
  delete global.addEventListener
  delete global.postMessage
  onPost = (): void => {}
})

test('create - with message port', async () => {
  const { port1, port2 } = new MessageChannel()
  const promise = create({ commandMap: { add: (a: number, b: number) => a + b } })
  expect(posted).toStrictEqual(['ready'])
  dispatch({ id: 1, jsonrpc: '2.0', method: 'initialize', params: ['message-port', port2] })
  const rpc = await promise
  expect(posted).toStrictEqual(['ready', { id: 1, jsonrpc: '2.0', result: null }])
  const response = new Promise<unknown>((resolve) => {
    port1.addEventListener('message', (event) => resolve(event.data), { once: true })
  })
  port1.start()
  port1.postMessage({ id: 2, jsonrpc: '2.0', method: 'add', params: [1, 2] })
  expect({ ...((await response) as object) }).toStrictEqual({ id: 2, jsonrpc: '2.0', result: 3 })
  await rpc.dispose()
  port1.close()
})

test('create - with global scope', async () => {
  const promise = create({ commandMap: { add: (a: number, b: number) => a + b } })
  dispatch({ id: 1, jsonrpc: '2.0', method: 'initialize', params: ['global'] })
  await promise
  const { promise: response, resolve } = Promise.withResolvers<void>()
  onPost = resolve
  dispatch({ id: 2, jsonrpc: '2.0', method: 'add', params: [2, 3] })
  await response
  expect(posted).toStrictEqual(['ready', { id: 2, jsonrpc: '2.0', result: 5 }])
})

test('create - unexpected first message', async () => {
  const promise = create({ commandMap: {} })
  dispatch({ id: 1, jsonrpc: '2.0', method: 'other', params: [] })
  await expect(promise).rejects.toThrow('unexpected first message')
})
