import { unwrapJsonRpcResult } from '@lvce-editor/json-rpc'
import type { IpcConnection } from '../JsonRpcTypes/JsonRpcTypes.ts'
import type { Rpc, RpcResult } from '../Rpc/Rpc.ts'
import * as JsonRpcEvent from '../JsonRpcEvent/JsonRpcEvent.ts'
import * as JsonRpcRequest from '../JsonRpcRequest/JsonRpcRequest.ts'
import { registerPromise } from '../RegisterPromise/RegisterPromise.ts'
import { RpcDisposedError } from '../RpcDisposedError/RpcDisposedError.ts'

type Callbacks = Record<number, (value: unknown) => void>

interface DisposeState {
  disposed: boolean
  readonly methods: Record<number, string>
}

const invokeHelper = async <T>(
  callbacks: Callbacks,
  state: DisposeState,
  ipc: IpcConnection,
  method: string,
  params: readonly unknown[],
  useSendAndTransfer: boolean,
): Promise<T> => {
  if (state.disposed) {
    throw new RpcDisposedError(method)
  }
  const { id, promise } = registerPromise(callbacks)
  state.methods[id] = method
  const message = JsonRpcRequest.create(id, method, params)
  if (useSendAndTransfer && ipc.sendAndTransfer) {
    ipc.sendAndTransfer(message)
  } else {
    ipc.send(message)
  }
  const responseMessage = await promise
  delete state.methods[id]
  return unwrapJsonRpcResult(responseMessage)
}

// A disposed connection can never deliver responses, so settle pending
// invocations instead of leaving their callers waiting forever.
const rejectPending = (callbacks: Callbacks, state: DisposeState): void => {
  for (const key of Object.keys(callbacks)) {
    const id = Number(key)
    const fn = callbacks[id]
    delete callbacks[id]
    fn({ error: new RpcDisposedError(state.methods[id] || 'request'), id, jsonrpc: '2.0' })
  }
}

export const createRpc = (ipc: IpcConnection): Rpc => {
  const callbacks: Record<number, (value: unknown) => void> = Object.create(null)
  const state: DisposeState = { disposed: false, methods: Object.create(null) }
  ipc._resolve = (id: number, response: unknown): void => {
    const fn = callbacks[id] as ((value: unknown) => void) | undefined
    if (!fn) {
      console.warn(`callback ${id} may already be disposed`)
      return
    }
    fn(response)
    delete callbacks[id]
  }
  const rpc: Rpc & { readonly ipc: IpcConnection } = {
    async dispose(): Promise<void> {
      state.disposed = true
      try {
        await ipc.dispose()
      } finally {
        rejectPending(callbacks, state)
      }
    },
    invoke(method: string, ...params: readonly unknown[]): Promise<RpcResult> {
      return invokeHelper(callbacks, state, ipc, method, params, false)
    },
    invokeAndTransfer(method: string, ...params: readonly unknown[]): Promise<RpcResult> {
      return invokeHelper(callbacks, state, ipc, method, params, true)
    },
    ipc,
    /**
    @deprecated
    */
    send(method: string, ...params: readonly unknown[]): void {
      const message = JsonRpcEvent.create(method, params)
      ipc.send(message)
    },
  }
  return rpc
}
