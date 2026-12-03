import { unwrapJsonRpcResult } from '@lvce-editor/json-rpc'
import type { IpcConnection } from '../JsonRpcTypes/JsonRpcTypes.ts'
import type { Rpc, RpcResult } from '../Rpc/Rpc.ts'
import * as JsonRpcEvent from '../JsonRpcEvent/JsonRpcEvent.ts'
import * as JsonRpcRequest from '../JsonRpcRequest/JsonRpcRequest.ts'
import { registerPromise } from '../RegisterPromise/RegisterPromise.ts'

type Callbacks = Record<number, (value: unknown) => void>

const invokeHelper = async <T>(
  callbacks: Callbacks,
  ipc: IpcConnection,
  method: string,
  params: readonly unknown[],
  useSendAndTransfer: boolean,
): Promise<T> => {
  const { id, promise } = registerPromise(callbacks)
  const message = JsonRpcRequest.create(id, method, params)
  if (useSendAndTransfer && ipc.sendAndTransfer) {
    ipc.sendAndTransfer(message)
  } else {
    ipc.send(message)
  }
  const responseMessage = await promise
  return unwrapJsonRpcResult(responseMessage)
}

export const createRpc = (ipc: IpcConnection): Rpc => {
  const callbacks: Record<number, (value: unknown) => void> = Object.create(null)
  ipc._resolve = (id: number, response: unknown): void => {
    const fn = callbacks[id]
    if (!fn) {
      console.warn(`callback ${id} may already be disposed`)
      return
    }
    fn(response)
    delete callbacks[id]
  }
  const rpc: Rpc & { readonly ipc: IpcConnection } = {
    async dispose(): Promise<void> {
      await ipc?.dispose()
    },
    invoke(method: string, ...params: readonly unknown[]): Promise<RpcResult> {
      return invokeHelper(callbacks, ipc, method, params, false)
    },
    invokeAndTransfer(method: string, ...params: readonly unknown[]): Promise<RpcResult> {
      return invokeHelper(callbacks, ipc, method, params, true)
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
