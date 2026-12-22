/* eslint-disable n/no-unsupported-features/es-syntax */
import { expect, test } from '@jest/globals'
import type { Rpc } from '../src/parts/Rpc/Rpc.ts'
import { createSmallRpc, restoreError, serializeError, type SmallRpcCommandMap } from '../src/parts/CreateSmallRpc/CreateSmallRpc.ts'
import * as PlainMessagePortRpc from '../src/parts/PlainMessagePortRpc/PlainMessagePortRpc.ts'

const createDeferred = <T>(): PromiseWithResolvers<T> => {
  return Promise.withResolvers<T>()
}

type ErrorWithProperties = Error & { readonly code?: unknown; readonly codeFrame?: unknown }

const getError = async (promise: Promise<unknown>): Promise<ErrorWithProperties> => {
  try {
    await promise
  } catch (error) {
    return error as ErrorWithProperties
  }
  throw new Error('expected promise to reject')
}

const createPair = (commandMap1: SmallRpcCommandMap, commandMap2: SmallRpcCommandMap): { readonly rpc1: Rpc; readonly rpc2: Rpc } => {
  const { port1, port2 } = new MessageChannel()
  const rpc1 = createSmallRpc(port1, commandMap1)
  const rpc2 = createSmallRpc(port2, commandMap2)
  return { rpc1, rpc2 }
}

test('invoke returns result', async () => {
  const { rpc1, rpc2 } = createPair({}, { add: (a: number, b: number) => a + b })
  expect(await rpc1.invoke('add', 1, 2)).toBe(3)
  await rpc1.dispose()
  await rpc2.dispose()
})

test('invoke supports async commands and undefined results', async () => {
  const { rpc1, rpc2 } = createPair({}, { noop: async () => undefined })
  expect(await rpc1.invoke('noop')).toBeNull()
  await rpc1.dispose()
  await rpc2.dispose()
})

test('invoke in both directions', async () => {
  const { rpc1, rpc2 } = createPair({ one: () => 1 }, { two: () => 2 })
  expect(await rpc1.invoke('two')).toBe(2)
  expect(await rpc2.invoke('one')).toBe(1)
  await rpc1.dispose()
  await rpc2.dispose()
})

test('concurrent invocations resolve independently', async () => {
  const deferreds = [createDeferred<number>(), createDeferred<number>()]
  const { rpc1, rpc2 } = createPair({}, { wait: (index: number) => deferreds[index].promise })
  const first = rpc1.invoke('wait', 0)
  const second = rpc1.invoke('wait', 1)
  deferreds[1].resolve(2)
  expect(await second).toBe(2)
  deferreds[0].resolve(1)
  expect(await first).toBe(1)
  await rpc1.dispose()
  await rpc2.dispose()
})

test('restores remote errors', async () => {
  const { rpc1, rpc2 } = createPair(
    {},
    {
      fail(): never {
        throw new TypeError('x is not a function')
      },
    },
  )
  const error = await getError(rpc1.invoke('fail'))
  expect(error).toBeInstanceOf(TypeError)
  expect(error.message).toBe('x is not a function')
  expect(error.stack).toContain('TypeError: x is not a function')
  expect(error.stack).toContain('fail')
  await rpc1.dispose()
  await rpc2.dispose()
})

test('restores error code and name', async () => {
  class CustomError extends Error {
    code = 'E_CUSTOM'
    constructor(message: string) {
      super(message)
      this.name = 'CustomError'
    }
  }
  const { rpc1, rpc2 } = createPair(
    {},
    {
      fail(): never {
        throw new CustomError('oops')
      },
    },
  )
  const error = await getError(rpc1.invoke('fail'))
  expect(error).toBeInstanceOf(Error)
  expect(error.message).toBe('oops')
  expect(error.name).toBe('CustomError')
  expect(error.code).toBe('E_CUSTOM')
  await rpc1.dispose()
  await rpc2.dispose()
})

test('command not found', async () => {
  const { rpc1, rpc2 } = createPair({}, {})
  const error = await getError(rpc1.invoke('missing'))
  expect(error.message).toBe('Command not found missing')
  expect(error.name).toBe('CommandNotFoundError')
  await rpc1.dispose()
  await rpc2.dispose()
})

test('send executes command without response', async () => {
  const { promise, resolve } = createDeferred<unknown>()
  const { rpc1, rpc2 } = createPair({}, { notify: resolve })
  rpc1.send('notify', 42)
  expect(await promise).toBe(42)
  await rpc1.dispose()
  await rpc2.dispose()
})

test('invokeAndTransfer transfers message ports', async () => {
  const { rpc1, rpc2 } = createPair({}, { receive: (value: { port: unknown }) => value.port instanceof MessagePort })
  const { port1 } = new MessageChannel()
  expect(await rpc1.invokeAndTransfer('receive', { port: port1 })).toBe(true)
  await rpc1.dispose()
  await rpc2.dispose()
})

test('ignores ready and unknown messages', async () => {
  const { port1, port2 } = new MessageChannel()
  const rpc = createSmallRpc(port2, { add: (a: number, b: number) => a + b })
  port1.postMessage('ready')
  port1.postMessage({ id: 999, jsonrpc: '2.0', result: 1 })
  const { promise, resolve } = createDeferred<unknown>()
  port1.addEventListener('message', (event) => resolve(event.data), { once: true })
  port1.start()
  port1.postMessage({ id: 1, jsonrpc: '2.0', method: 'add', params: [1, 2] })
  expect({ ...((await promise) as object) }).toStrictEqual({ id: 1, jsonrpc: '2.0', result: 3 })
  port1.close()
  await rpc.dispose()
})

test('interoperates with existing rpc implementation', async () => {
  const { port1, port2 } = new MessageChannel()
  const small = createSmallRpc(port1, { smallCommand: (value: number) => value * 2 })
  const full = await PlainMessagePortRpc.create({
    commandMap: {
      fullCommand: (value: number) => value + 1,
      fullError(): never {
        throw new SyntaxError('bad syntax')
      },
    },
    messagePort: port2,
  })
  expect(await small.invoke('fullCommand', 1)).toBe(2)
  expect(await full.invoke('smallCommand', 2)).toBe(4)
  const error = await getError(small.invoke('fullError'))
  expect(error).toBeInstanceOf(SyntaxError)
  expect(error.message).toBe('bad syntax')
  const fullError = await getError(full.invoke('missing'))
  expect(fullError.message).toBe('Command not found missing')
  await small.dispose()
  await full.dispose()
})

test('restoreError - method not found', () => {
  const error = restoreError({ code: -32_601, data: 'Error: method not found\n    at x', message: 'method not found' })
  expect(error.message).toBe('method not found')
  expect(error.name).toBe('JsonRpcError')
  expect((error as ErrorWithProperties).code).toBe(-32_601)
})

test('restoreError - without message', () => {
  const error = restoreError({ code: -32_001 })
  expect(error.message).toBe('JsonRpc Error: {"code":-32001}')
})

test('restoreError - code frame', () => {
  const error = restoreError({ data: { codeFrame: 'frame', stack: '    at x', type: 'Error' }, message: 'oops' })
  expect((error as ErrorWithProperties).codeFrame).toBe('frame')
  expect(error.stack).toContain('Error: oops\n    at x')
})

test('serializeError - non error value', () => {
  expect(serializeError('oops')).toStrictEqual({
    code: -32_001,
    data: { code: undefined, codeFrame: undefined, name: undefined, stack: '', type: 'String' },
    message: 'oops',
  })
})

test('dispose rejects pending invocations', async () => {
  const deferred = createDeferred<number>()
  const { rpc1, rpc2 } = createPair({}, { wait: () => deferred.promise })
  const pending = rpc1.invoke('wait')
  await rpc1.dispose()
  const error = await getError(pending)
  expect(error.name).toBe('RpcDisposedError')
  expect(error.message).toBe('Rpc was disposed before wait received a response')
  deferred.resolve(1)
  await rpc2.dispose()
})

test('invoke after dispose rejects', async () => {
  const { rpc1, rpc2 } = createPair({}, { one: () => 1 })
  await rpc1.dispose()
  const error = await getError(rpc1.invoke('one'))
  expect(error.name).toBe('RpcDisposedError')
  await rpc2.dispose()
})
