import { IpcParentWithNodeForkedProcess } from '@lvce-editor/ipc'
import type { Rpc } from '../Rpc/Rpc.ts'
import * as Command from '../Command/Command.ts'
import * as CreateRpc from '../CreateRpc/CreateRpc.ts'
import * as HandleIpc from '../HandleIpc/HandleIpc.ts'

export const create = async ({
  argv,
  commandMap,
  env,
  execArgv,
  path,
  stdio,
}: {
  commandMap: Readonly<Record<string, unknown>>
  argv?: readonly string[]
  execArgv?: readonly string[]
  isMessagePortOpen?: boolean
  path: string
  stdio?: string
  env?: Readonly<Record<string, string | undefined>>
}): Promise<Rpc> => {
  // TODO create a commandMap per rpc instance
  Command.register(commandMap)
  const rawIpc = await IpcParentWithNodeForkedProcess.create({
    argv,
    env,
    execArgv,
    path,
    stdio,
  })
  const ipc = IpcParentWithNodeForkedProcess.wrap(rawIpc)
  HandleIpc.handleIpc(ipc)
  const rpc = CreateRpc.createRpc(ipc)
  return rpc
}
