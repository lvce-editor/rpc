import type { Rpc } from '../Rpc/Rpc.ts'
import { RpcDisposedError } from '../RpcDisposedError/RpcDisposedError.ts'

// A small json rpc implementation for web workers and message ports.
// Unlike the regular rpc implementations, it does not depend on
// @lvce-editor/ipc, @lvce-editor/json-rpc or a global command registry.

export interface SmallRpcPort {
  readonly addEventListener: (type: 'message', listener: (event: MessageEvent) => void, options?: AddEventListenerOptions) => void
  readonly close?: () => void
  readonly postMessage: (message: unknown, transfer: Transferable[]) => void
  readonly start?: () => void
}

export type SmallRpcCommandMap = Readonly<Record<string, (...args: readonly never[]) => unknown>>

interface JsonRpcMessage {
  readonly error?: unknown
  readonly id?: number
  readonly method?: string
  readonly params?: readonly unknown[]
  readonly result?: unknown
}

interface ErrorLike {
  readonly code?: unknown
  readonly codeFrame?: unknown
  readonly data?: unknown
  readonly message?: unknown
  readonly name?: unknown
  readonly stack?: unknown
  readonly type?: unknown
}

const Custom = -32_001
const MethodNotFound = -32_601

const isTransferrable = (value: unknown): value is MessagePort | OffscreenCanvas => {
  return (
    (typeof MessagePort !== 'undefined' && value instanceof MessagePort) ||
    (typeof OffscreenCanvas !== 'undefined' && value instanceof OffscreenCanvas)
  )
}

const getTransferrables = (value: unknown, transfer: Transferable[] = []): Transferable[] => {
  if (isTransferrable(value)) {
    transfer.push(value)
  } else if (value && typeof value === 'object') {
    for (const child of Object.values(value)) {
      getTransferrables(child, transfer)
    }
  }
  return transfer
}

const getErrorConstructor = (type: unknown): ErrorConstructor => {
  switch (type) {
    case 'ReferenceError':
      return ReferenceError
    case 'SyntaxError':
      return SyntaxError
    case 'TypeError':
      return TypeError
    default:
      return Error
  }
}

const getString = (...values: readonly unknown[]): string => {
  for (const value of values) {
    if (typeof value === 'string' && value) {
      return value
    }
  }
  return ''
}

const setProperty = (error: Error, key: string, value: unknown): void => {
  Object.defineProperty(error, key, { configurable: true, value, writable: true })
}

const getRemoteStack = (error: ErrorLike, data: ErrorLike): string => {
  if (typeof data.stack === 'string') {
    return data.stack
  }
  if (typeof error.data === 'string') {
    return error.data
  }
  return ''
}

export const restoreError = (rawError: unknown): Error => {
  const error: ErrorLike = rawError && typeof rawError === 'object' ? rawError : {}
  const data: ErrorLike = error.data && typeof error.data === 'object' ? error.data : {}
  const isMethodNotFound = error.code === MethodNotFound
  const message = typeof error.message === 'string' ? error.message : `JsonRpc Error: ${JSON.stringify(rawError)}`
  const type = getString(data.type, error.type)
  const restoredError = new (getErrorConstructor(type))(message)
  const name = getString(data.name, type, isMethodNotFound ? 'JsonRpcError' : '')
  if (name) {
    setProperty(restoredError, 'name', name)
  }
  const code = data.code ?? (isMethodNotFound ? error.code : undefined)
  if (typeof code === 'string' || typeof code === 'number') {
    setProperty(restoredError, 'code', code)
  }
  if (data.codeFrame) {
    setProperty(restoredError, 'codeFrame', data.codeFrame)
  }
  const remoteStack = getRemoteStack(error, data)
  if (remoteStack) {
    const localStack = (restoredError.stack || '').split('\n').slice(1).join('\n')
    setProperty(restoredError, 'stack', `${type || name || 'Error'}: ${message}\n${remoteStack}\n${localStack}`)
  }
  return restoredError
}

const getStackWithoutMessage = (stack: unknown): string => {
  if (typeof stack !== 'string') {
    return ''
  }
  const newLineIndex = stack.indexOf('\n')
  if (newLineIndex !== -1 && !stack.slice(0, newLineIndex).trim().startsWith('at ')) {
    return stack.slice(newLineIndex + 1)
  }
  return stack
}

export const serializeError = (rawError: unknown): unknown => {
  const error: ErrorLike = rawError && typeof rawError === 'object' ? rawError : {}
  return {
    code: Custom,
    data: {
      code: error.code,
      codeFrame: error.codeFrame,
      name: error.name,
      stack: getStackWithoutMessage(error.stack),
      type: (rawError as { constructor?: { name?: string } } | undefined)?.constructor?.name,
    },
    message: rawError instanceof Error ? rawError.message : String(rawError),
  }
}

class CommandNotFoundError extends Error {
  constructor(command: string) {
    super(`Command not found ${command}`)
    this.name = 'CommandNotFoundError'
  }
}

export const createSmallRpc = (port: SmallRpcPort, commandMap: SmallRpcCommandMap): Rpc => {
  const callbacks: Record<number, (message: JsonRpcMessage) => void> = Object.create(null)
  const methods: Record<number, string> = Object.create(null)
  let id = 0
  let disposed = false

  const execute = async (method: string, params: readonly unknown[]): Promise<unknown> => {
    const fn = commandMap[method] as ((...args: readonly unknown[]) => unknown) | undefined
    if (typeof fn !== 'function') {
      throw new CommandNotFoundError(method)
    }
    return fn(...params)
  }

  const getResponse = async (message: JsonRpcMessage): Promise<JsonRpcMessage> => {
    try {
      const result = await execute(String(message.method), message.params || [])
      return { id: message.id, jsonrpc: '2.0', result: result ?? null } as JsonRpcMessage
    } catch (error) {
      return { error: serializeError(error), id: message.id, jsonrpc: '2.0' } as JsonRpcMessage
    }
  }

  const handleRequest = async (message: JsonRpcMessage): Promise<void> => {
    const response = await getResponse(message)
    if (!('id' in message)) {
      return
    }
    try {
      port.postMessage(response, [])
    } catch (error) {
      port.postMessage({ error: serializeError(error), id: message.id, jsonrpc: '2.0' }, [])
    }
  }

  const handleMessage = (event: MessageEvent): void => {
    const message: unknown = event.data
    if (!message || typeof message !== 'object') {
      return
    }
    const jsonRpcMessage = message as JsonRpcMessage
    if ('method' in jsonRpcMessage) {
      void handleRequest(jsonRpcMessage)
      return
    }
    const callback = callbacks[Number(jsonRpcMessage.id)] as ((message: JsonRpcMessage) => void) | undefined
    if (!callback) {
      return
    }
    delete callbacks[Number(jsonRpcMessage.id)]
    callback(jsonRpcMessage)
  }

  const invoke = async (method: string, params: readonly unknown[], transfer: boolean): Promise<unknown> => {
    if (disposed) {
      throw new RpcDisposedError(method)
    }
    const messageId = ++id
    const promise = new Promise<JsonRpcMessage>((resolve) => {
      callbacks[messageId] = resolve
    })
    methods[messageId] = method
    port.postMessage({ id: messageId, jsonrpc: '2.0', method, params }, transfer ? getTransferrables(params) : [])
    const response = await promise
    delete methods[messageId]
    if (response.error instanceof RpcDisposedError) {
      throw response.error
    }
    if ('error' in response) {
      throw restoreError(response.error)
    }
    return response.result
  }

  // A closed port can never deliver responses, so settle pending invocations
  // instead of leaving their callers waiting forever.
  const rejectPending = (): void => {
    for (const key of Object.keys(callbacks)) {
      const messageId = Number(key)
      const callback = callbacks[messageId]
      delete callbacks[messageId]
      callback({ error: new RpcDisposedError(methods[messageId] || 'request'), id: messageId })
    }
  }

  port.addEventListener('message', handleMessage)
  port.start?.()

  return {
    async dispose(): Promise<void> {
      disposed = true
      try {
        port.close?.()
      } finally {
        rejectPending()
      }
    },
    invoke(method: string, ...params: readonly unknown[]): Promise<unknown> {
      return invoke(method, params, false)
    },
    invokeAndTransfer(method: string, ...params: readonly unknown[]): Promise<unknown> {
      return invoke(method, params, true)
    },
    send(method: string, ...params: readonly unknown[]): void {
      port.postMessage({ jsonrpc: '2.0', method, params }, [])
    },
  }
}
