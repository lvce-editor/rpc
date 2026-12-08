/* eslint-disable @typescript-eslint/no-misused-promises */
import type { Rpc } from '../Rpc/Rpc.ts'
import { createSmallRpc, type SmallRpcCommandMap } from '../CreateSmallRpc/CreateSmallRpc.ts'

export const create = async ({
  commandMap,
  send,
}: {
  commandMap: SmallRpcCommandMap
  send: (port: MessagePort) => Promise<void>
}): Promise<Rpc> => {
  let rpcPromise: Promise<Rpc> | undefined
  const getRpc = (): Promise<Rpc> => {
    rpcPromise ||= (async (): Promise<Rpc> => {
      const { port1, port2 } = new MessageChannel()
      await send(port1)
      return createSmallRpc(port2, commandMap)
    })()
    return rpcPromise
  }
  return {
    async dispose(): Promise<void> {
      const rpc = await getRpc()
      await rpc.dispose()
    },
    async invoke(method: string, ...params: readonly unknown[]): Promise<unknown> {
      const rpc = await getRpc()
      return rpc.invoke(method, ...params)
    },
    async invokeAndTransfer(method: string, ...params: readonly unknown[]): Promise<unknown> {
      const rpc = await getRpc()
      return rpc.invokeAndTransfer(method, ...params)
    },
    async send(method: string, ...params: readonly unknown[]): Promise<void> {
      const rpc = await getRpc()
      rpc.send(method, ...params)
    },
  }
}
