import { IpcParentWithNodeWorker } from '@lvce-editor/ipc'
import type { RpcWithStdio } from '../RpcWithStdio/RpcWithStdio.ts'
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
  path: string
  stdio?: string
  env?: Readonly<Record<string, string | undefined>>
}): Promise<RpcWithStdio> => {
  // TODO create a commandMap per rpc instance
  Command.register(commandMap)
  const rawIpc = await IpcParentWithNodeWorker.create({
    argv,
    env,
    execArgv,
    path,
    stdio,
  })
  const ipc = IpcParentWithNodeWorker.wrap(rawIpc)
  HandleIpc.handleIpc(ipc)
  const rpc = CreateRpc.createRpc(ipc)
  const { _rawIpc: streams } = ipc as typeof ipc & { readonly _rawIpc: Pick<RpcWithStdio, 'stderr' | 'stdout'> }
  return Object.assign(rpc, { stderr: streams.stderr, stdout: streams.stdout })
}
