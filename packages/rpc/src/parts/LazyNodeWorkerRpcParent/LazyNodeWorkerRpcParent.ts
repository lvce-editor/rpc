import type { Rpc } from '../Rpc/Rpc.ts'
import * as NodeWorkerRpcParent from '../NodeWorkerRpcParent/NodeWorkerRpcParent.ts'
import { createSharedLazyRpc } from '../SharedLazyRpc/SharedLazyRpc.ts'

export const create = ({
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
}): Rpc => {
  return createSharedLazyRpc(() => {
    return NodeWorkerRpcParent.create({
      argv,
      commandMap,
      env,
      execArgv,
      path,
      stdio,
    })
  })
}
