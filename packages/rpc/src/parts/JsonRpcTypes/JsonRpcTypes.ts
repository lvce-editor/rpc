export interface IJsonRpcRequest<TParams = unknown> {
  readonly id?: number | string
  readonly jsonrpc: '2.0'
  readonly method: string
  readonly params?: TParams
}

export interface JsonRpcEvent<TParams = unknown> {
  readonly jsonrpc: '2.0'
  readonly method: string
  readonly params: TParams
}

export interface IpcConnection {
  _resolve?: (id: number, response: unknown) => void
  readonly dispose: () => void | Promise<void>
  execute?: (method: string, ...params: readonly unknown[]) => Promise<unknown>
  requiresSocket?: (method: string) => boolean
  readonly send: (message: unknown) => void
  readonly sendAndTransfer?: (message: unknown, transfer?: readonly unknown[]) => void
}
