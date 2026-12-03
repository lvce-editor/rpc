import type { unwrapJsonRpcResult } from '@lvce-editor/json-rpc'

export type RpcResult = ReturnType<typeof unwrapJsonRpcResult>

export interface Rpc {
  readonly dispose: () => Promise<void>
  readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<RpcResult>
  readonly invokeAndTransfer: (method: string, ...params: readonly unknown[]) => Promise<RpcResult>
  readonly send: (method: string, ...params: readonly unknown[]) => void
}
