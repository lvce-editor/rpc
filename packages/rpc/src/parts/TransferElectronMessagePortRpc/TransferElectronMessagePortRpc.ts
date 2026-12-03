import type { Rpc } from '../Rpc/Rpc.ts'
import * as ElectronMessagePortRpcClient from '../ElectronMessagePortRpcClient/ElectronMessagePortRpcClient.ts'

type ElectronMessagePort = Parameters<typeof ElectronMessagePortRpcClient.create>[0]['messagePort']

export interface TransferOptions {
  readonly commandMap: Readonly<Record<string, unknown>>
  readonly getPortTuple?: () =>
    | Readonly<{ port1: ElectronMessagePort; port2: ElectronMessagePort }>
    | Promise<Readonly<{ port1: ElectronMessagePort; port2: ElectronMessagePort }>>
  readonly send: (port: ElectronMessagePort) => Promise<void>
}

export const create = async ({ commandMap, getPortTuple, send }: TransferOptions): Promise<Rpc> => {
  if (!getPortTuple) {
    throw new TypeError('getPortTuple is not a function')
  }
  const { port1, port2 } = await getPortTuple()
  await send(port1)
  const rpc = ElectronMessagePortRpcClient.create({
    commandMap,
    messagePort: port2,
  })
  return rpc
}
