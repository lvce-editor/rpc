import type { Rpc } from '../Rpc/Rpc.ts'
import { createSmallRpc, type SmallRpcCommandMap } from '../CreateSmallRpc/CreateSmallRpc.ts'

export const create = async ({
  commandMap,
  messagePort,
}: {
  commandMap: SmallRpcCommandMap
  messagePort: MessagePort
}): Promise<Rpc> => {
  return createSmallRpc(messagePort, commandMap)
}
