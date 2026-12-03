import type { Rpc } from '../Rpc/Rpc.ts'
import { createSharedLazyRpc } from '../SharedLazyRpc/SharedLazyRpc.ts'
import * as TransferElectronMessagePortRpc from '../TransferElectronMessagePortRpc/TransferElectronMessagePortRpc.ts'

export const create = async ({
  commandMap,
  getPortTuple,
  send,
}: TransferElectronMessagePortRpc.TransferOptions): Promise<Rpc> => {
  return createSharedLazyRpc(() => {
    return TransferElectronMessagePortRpc.create({
      commandMap,
      getPortTuple,
      send,
    })
  })
}
