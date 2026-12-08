import { IpcParentWithElectronUtilityProcess } from '@lvce-editor/ipc'
import type { Rpc } from '../Rpc/Rpc.ts'
import * as CreateRpc from '../CreateRpc/CreateRpc.ts'
import * as FormatUtilityProcessName from '../FormatUtilityProcessName/FormatUtilityProcessName.ts'
import * as HandleIpc from '../HandleIpc/HandleIpc.ts'
import * as UtilityProcessState from '../UtilityProcessState/UtilityProcessState.ts'

const { create } = IpcParentWithElectronUtilityProcess

const { wrap } = IpcParentWithElectronUtilityProcess

interface UtilityProcess {
  readonly off: (event: 'exit', listener: () => void) => void
  readonly on: (event: 'exit', listener: () => void) => void
  readonly pid?: number
}

const effects = ({ name, rawIpc }: { name: string; rawIpc: UtilityProcess }): void => {
  if (!rawIpc.pid) {
    return
  }
  const { pid } = rawIpc
  const formattedName = FormatUtilityProcessName.formatUtilityProcessName(name)
  UtilityProcessState.add(pid, rawIpc, formattedName)
  const cleanup = (): void => {
    UtilityProcessState.remove(pid)
    rawIpc.off('exit', handleExit)
  }
  const handleExit = (): void => {
    cleanup()
  }
  rawIpc.on('exit', handleExit)
}

export const createUtilityProcessRpc = async ({
  env,
  name,
}: {
  env?: Readonly<Record<string, string | undefined>>
  name: string
}): Promise<Rpc> => {
  const rawIpc = await create({
    env,
  })
  // The IPC type declares a structural MessagePortMainLike; at runtime this is the Electron UtilityProcess.
  effects({ name, rawIpc: rawIpc as unknown as UtilityProcess })
  const ipc = wrap(rawIpc)
  HandleIpc.handleIpc(ipc)
  const rpc = CreateRpc.createRpc(ipc)
  return rpc
}
