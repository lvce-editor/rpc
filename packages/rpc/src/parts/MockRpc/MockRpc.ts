import type { Rpc } from '../Rpc/Rpc.ts'

/**
@deprecated use createMockRpc instead
*/
export const create = ({
  commandMap,
  invoke,
  invokeAndTransfer,
}: {
  invoke: Rpc['invoke']
  invokeAndTransfer?: Rpc['invokeAndTransfer']
  commandMap?: Readonly<Record<string, unknown>>
}): Rpc => {
  const mockRpc = {
    invoke,
    invokeAndTransfer,
  } as Rpc
  return mockRpc
}
