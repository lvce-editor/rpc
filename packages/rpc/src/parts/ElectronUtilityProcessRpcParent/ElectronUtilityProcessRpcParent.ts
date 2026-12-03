import { IpcParentWithElectronUtilityProcess } from '@lvce-editor/ipc'
import type { Rpc } from '../Rpc/Rpc.ts'
import * as Command from '../Command/Command.ts'
import * as CreateRpc from '../CreateRpc/CreateRpc.ts'
import * as HandleIpc from '../HandleIpc/HandleIpc.ts'

export const create = async ({
  argv,
  commandMap,
  env,
  execArgv,
  name,
  path,
  requiresSocket,
}: {
  commandMap: Readonly<Record<string, unknown>>
  env?: Readonly<Record<string, string | undefined>>
  argv?: readonly string[]
  execArgv?: readonly string[]
  path: string
  name: string
  requiresSocket?: (method: string) => boolean
}): Promise<Rpc> => {
  // TODO create a commandMap per rpc instance
  Command.register(commandMap)
  const rawIpc = await IpcParentWithElectronUtilityProcess.create({
    argv,
    env,
    execArgv,
    name,
    path,
  })
  const ipc = IpcParentWithElectronUtilityProcess.wrap(rawIpc)
  if (requiresSocket) {
    Object.assign(ipc, { requiresSocket })
  }
  HandleIpc.handleIpc(ipc)
  const rpc = CreateRpc.createRpc(ipc)
  return rpc
}
