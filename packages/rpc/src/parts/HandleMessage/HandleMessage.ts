import { handleJsonRpcMessage } from '@lvce-editor/json-rpc'
import type { IpcConnection } from '../JsonRpcTypes/JsonRpcTypes.ts'
import * as Command from '../Command/Command.ts'

const requiresSocket = (): boolean => {
  return false
}

const preparePrettyError = (error: unknown): unknown => {
  return error
}

const logError = (): void => {
  // handled by renderer worker
}

export const handleMessage = (event: Readonly<{ data: unknown; target?: Readonly<IpcConnection> }>): Promise<void> => {
  if (event.data === 'ready') {
    return Promise.resolve()
  }
  const target = event.target as Readonly<IpcConnection>
  const actualRequiresSocket = target?.requiresSocket || requiresSocket
  const actualExecute = target?.execute || Command.execute

  return handleJsonRpcMessage(
    target,
    event.data,
    actualExecute,
    target._resolve,
    preparePrettyError,
    logError,
    actualRequiresSocket,
  )
}
