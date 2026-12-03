/* eslint-disable @typescript-eslint/no-misused-promises */
import type { Rpc, RpcResult } from '../Rpc/Rpc.ts'

export const createSharedLazyRpc = (factory: () => Promise<Rpc>): Rpc => {
  let rpcPromise: Promise<Rpc> | undefined
  const getOrCreate = (): Promise<Rpc> => {
    if (!rpcPromise) {
      rpcPromise = factory()
    }
    return rpcPromise
  }
  return {
    async dispose(): Promise<void> {
      const rpc = await getOrCreate()
      await rpc.dispose()
    },
    async invoke(method, ...params): Promise<RpcResult> {
      const rpc = await getOrCreate()
      return rpc.invoke(method, ...params)
    },
    async invokeAndTransfer(method, ...params): Promise<RpcResult> {
      const rpc = await getOrCreate()
      return rpc.invokeAndTransfer(method, ...params)
    },
    async send(method, ...params): Promise<void> {
      const rpc = await getOrCreate()
      rpc.send(method, ...params)
    },
  }
}
