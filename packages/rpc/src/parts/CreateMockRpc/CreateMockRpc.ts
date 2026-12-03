import type { Rpc, RpcResult } from '../Rpc/Rpc.ts'

export interface MockRpc extends Rpc {
  readonly invocations: readonly (readonly [string, ...unknown[]])[]
}

export const createMockRpc = ({ commandMap }: { commandMap?: Readonly<Record<string, unknown>> }): MockRpc => {
  const invocations: [string, ...unknown[]][] = []
  const invoke = (method: string, ...params: readonly unknown[]): RpcResult => {
    invocations.push([method, ...params])
    const command = commandMap?.[method] as ((...args: readonly unknown[]) => unknown) | undefined
    if (!command) {
      throw new Error(`command ${method} not found`)
    }
    return command(...params)
  }
  const mockRpc: MockRpc = {
    invocations,
    invoke,
    invokeAndTransfer: invoke,
  } as unknown as MockRpc
  return mockRpc
}
