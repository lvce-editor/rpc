import type { Rpc } from '../Rpc/Rpc.ts'
import * as ElectronMessagePortRpcClient from '../ElectronMessagePortRpcClient/ElectronMessagePortRpcClient.ts'
import * as ElectronUtilityProcessRpcClient from '../ElectronUtilityProcessRpcClient/ElectronUtilityProcessRpcClient.ts'
import * as NodeForkedProcessRpcClient from '../NodeForkedProcessRpcClient/NodeForkedProcessRpcClient.ts'
import * as NodeWebSocketRpcClient from '../NodeWebSocketRpcClient/NodeWebSocketRpcClient.ts'

interface CreateOptions {
  readonly commandMap: Record<string, unknown>
}

interface RpcWithIpc extends Rpc {
  readonly ipc?: {
    readonly addEventListener?: (event: string, listener: () => void) => void
    readonly on?: (event: string, listener: () => void) => void
    readonly once?: (event: string, listener: () => void) => void
  }
}

const electronUtilityProcessType = '--ipc-type=electron-utility-process'
const nodeForkedProcessType = '--ipc-type=node-forked-process'

const exit = (): void => {
  // eslint-disable-next-line n/no-process-exit, unicorn/no-process-exit
  process.exit(0)
}

const exitWhenClosed = (rpc: RpcWithIpc): void => {
  const { ipc } = rpc
  if (ipc?.addEventListener) {
    ipc.addEventListener('close', exit)
  } else if (ipc?.once) {
    ipc.once('close', exit)
  } else if (ipc?.on) {
    ipc.on('close', exit)
  }
}

const getParentRpcFactory = (argv: readonly string[]): typeof ElectronUtilityProcessRpcClient.create => {
  if (argv.includes(electronUtilityProcessType)) {
    return ElectronUtilityProcessRpcClient.create
  }
  if (argv.includes(nodeForkedProcessType)) {
    return NodeForkedProcessRpcClient.create
  }
  throw new Error('[node-rpc-process] unknown ipc type')
}

export const create = async ({ commandMap }: CreateOptions): Promise<Rpc> => {
  // Electron delivers a MessagePortMain here, which is the port type the IPC child expects.
  type ElectronMessagePort = Parameters<typeof ElectronMessagePortRpcClient.create>[0]['messagePort']
  let attached = false
  let controlPortAttached = false

  const attach = async (createRpc: () => Promise<Rpc>): Promise<void> => {
    if (attached) {
      throw new Error('Node rpc process already has a connection')
    }
    attached = true
    try {
      const rpc = (await createRpc()) as RpcWithIpc
      exitWhenClosed(rpc)
    } catch (error) {
      attached = false
      throw error
    }
  }

  const parentCommandMap: Record<string, (...args: readonly never[]) => unknown> = {
    async 'HandleElectronMessagePort.handleElectronMessagePort'(messagePort: ElectronMessagePort): Promise<void> {
      if (controlPortAttached) {
        throw new Error('Node rpc process already has a control connection')
      }
      controlPortAttached = true
      try {
        const rpc = (await ElectronMessagePortRpcClient.create({
          commandMap: parentCommandMap,
          messagePort,
        })) as RpcWithIpc
        exitWhenClosed(rpc)
      } catch (error) {
        controlPortAttached = false
        throw error
      }
    },
    'NodeRpcProcess.handleElectronMessagePort'(messagePort: ElectronMessagePort): Promise<void> {
      return attach(() => ElectronMessagePortRpcClient.create({ commandMap, messagePort }))
    },
    'NodeRpcProcess.handleWebSocket'(handle: unknown, request: unknown): Promise<void> {
      return attach(() => NodeWebSocketRpcClient.create({ commandMap, handle, request }))
    },
  }

  process.once('disconnect', exit)
  try {
    const createParentRpc = getParentRpcFactory(process.argv)
    return await createParentRpc({ commandMap: parentCommandMap })
  } catch (error) {
    process.off('disconnect', exit)
    throw error
  }
}
