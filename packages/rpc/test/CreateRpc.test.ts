import { expect, jest, test } from '@jest/globals'
import type { IJsonRpcRequest } from '../src/parts/JsonRpcTypes/JsonRpcTypes.ts'
import * as CreateRpc from '../src/parts/CreateRpc/CreateRpc.js'
import * as HandleIpc from '../src/parts/HandleIpc/HandleIpc.js'

class MockIpc extends EventTarget {
  #port1: MessagePort
  #port2: MessagePort
  send: jest.Mock
  sendAndTransfer: jest.Mock

  constructor() {
    super()
    const channel = new MessageChannel()
    this.#port1 = channel.port1
    this.#port2 = channel.port2

    this.#port2.addEventListener('message', (event) => {
      const newEvent = new MessageEvent('message', {
        data: event.data,
      })
      this.dispatchEvent(newEvent)
    })

    this.send = jest.fn((message: unknown) => {
      this.#port1.postMessage(message)
    })

    this.sendAndTransfer = jest.fn((message: unknown, transfer: unknown) => {
      this.#port1.postMessage(message, { transfer: transfer as Transferable[] | undefined })
    })
  }

  dispose(): void {
    this.#port1.close()
    this.#port2.close()
  }
}

test('createRpc - creates rpc object with expected methods', () => {
  const mockIpc = new MockIpc()
  const rpc = CreateRpc.createRpc(mockIpc)
  expect(typeof rpc.send).toBe('function')
  expect(typeof rpc.invoke).toBe('function')
  expect(typeof rpc.invokeAndTransfer).toBe('function')
  mockIpc.dispose()
})

test('createRpc - send method calls underlying ipc send', () => {
  const mockIpc = new MockIpc()
  const rpc = CreateRpc.createRpc(mockIpc)
  rpc.send('test-method', 'arg1', 'arg2')
  expect(mockIpc.send).toHaveBeenCalledWith({
    jsonrpc: '2.0',
    method: 'test-method',
    params: ['arg1', 'arg2'],
  })
  mockIpc.dispose()
})

test('createRpc - invoke method sends message and receives response', async () => {
  const mockIpc = new MockIpc()
  HandleIpc.handleIpc(mockIpc)
  const rpc = CreateRpc.createRpc(mockIpc)

  mockIpc.send.mockImplementation((message: unknown) => {
    mockIpc.dispatchEvent(
      new MessageEvent('message', {
        data: {
          id: (message as IJsonRpcRequest).id,
          jsonrpc: '2.0',
          result: 'test-result',
        },
      }),
    )
  })

  const result = await rpc.invoke('test-method', 'arg1', 'arg2')
  expect(mockIpc.send).toHaveBeenCalledWith({
    id: expect.any(Number),
    jsonrpc: '2.0',
    method: 'test-method',
    params: ['arg1', 'arg2'],
  })
  expect(result).toBe('test-result')
  mockIpc.dispose()
})

test('createRpc - invoke method handles rejection', async () => {
  const mockIpc = new MockIpc()
  HandleIpc.handleIpc(mockIpc)

  mockIpc.send.mockImplementation((message: unknown) => {
    mockIpc.dispatchEvent(
      new MessageEvent('message', {
        data: {
          error: {
            message: 'Test error',
          },
          id: (message as IJsonRpcRequest).id,
          jsonrpc: '2.0',
        },
      }),
    )
  })

  const rpc = CreateRpc.createRpc(mockIpc)
  await expect(rpc.invoke('test-method', 'arg1')).rejects.toThrow('Test error')
  mockIpc.dispose()
})

test('createRpc - invokeAndTransfer method sends message with transfer and receives response', async () => {
  const mockIpc = new MockIpc()
  HandleIpc.handleIpc(mockIpc)
  const rpc = CreateRpc.createRpc(mockIpc)
  const transferable = new ArrayBuffer(8)

  mockIpc.sendAndTransfer.mockImplementation((message: unknown) => {
    mockIpc.dispatchEvent(
      new MessageEvent('message', {
        data: {
          id: (message as IJsonRpcRequest).id,
          jsonrpc: '2.0',
          result: 'test-result',
        },
      }),
    )
  })

  const result = await rpc.invokeAndTransfer('test-method', transferable)
  expect(mockIpc.sendAndTransfer).toHaveBeenCalledWith({
    id: expect.any(Number),
    jsonrpc: '2.0',
    method: 'test-method',
    params: [transferable],
  })
  expect(result).toBe('test-result')
  mockIpc.dispose()
})

test('createRpc - invokeAndTransfer method handles rejection', async () => {
  const mockIpc = new MockIpc()
  HandleIpc.handleIpc(mockIpc)
  const transferable = new ArrayBuffer(8)

  mockIpc.sendAndTransfer.mockImplementation((message: unknown) => {
    mockIpc.dispatchEvent(
      new MessageEvent('message', {
        data: {
          error: {
            message: 'Test error',
          },
          id: (message as IJsonRpcRequest).id,
          jsonrpc: '2.0',
        },
      }),
    )
  })

  const rpc = CreateRpc.createRpc(mockIpc)
  await expect(rpc.invokeAndTransfer('test-method', transferable)).rejects.toThrow('Test error')
  mockIpc.dispose()
})

test('createRpc - dispose rejects pending invocations', async () => {
  const mockIpc = new MockIpc()
  HandleIpc.handleIpc(mockIpc)
  mockIpc.send.mockImplementation(() => {
    // The remote side never responds, for example because its worker was terminated.
  })
  const rpc = CreateRpc.createRpc(mockIpc)
  const pending = rpc.invoke('test-method')
  await rpc.dispose()
  await expect(pending).rejects.toThrow('Rpc was disposed before test-method received a response')
})

test('createRpc - invoke after dispose rejects without sending', async () => {
  const mockIpc = new MockIpc()
  const rpc = CreateRpc.createRpc(mockIpc)
  await rpc.dispose()
  await expect(rpc.invoke('test-method')).rejects.toThrow('Rpc was disposed before test-method received a response')
  expect(mockIpc.send).not.toHaveBeenCalled()
})
