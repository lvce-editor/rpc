import type { Rpc } from '../Rpc/Rpc.ts'
import { createSmallRpc, type SmallRpcCommandMap, type SmallRpcPort } from '../CreateSmallRpc/CreateSmallRpc.ts'

interface InitializeMessage {
  readonly id?: number
  readonly method?: string
  readonly params?: readonly unknown[]
}

const waitForFirstMessage = (target: SmallRpcPort): Promise<InitializeMessage | undefined> => {
  return new Promise((resolve) => {
    target.addEventListener('message', (event: MessageEvent) => resolve(event.data), { once: true })
  })
}

export const create = async ({ commandMap }: { commandMap: SmallRpcCommandMap }): Promise<Rpc> => {
  const global = globalThis as unknown as SmallRpcPort
  const firstMessagePromise = waitForFirstMessage(global)
  global.postMessage('ready', [])
  const firstMessage = await firstMessagePromise
  if (firstMessage?.method !== 'initialize' || !firstMessage.params) {
    throw new Error('unexpected first message')
  }
  if (firstMessage.params[0] === 'message-port') {
    global.postMessage({ id: firstMessage.id, jsonrpc: '2.0', result: null }, [])
    return createSmallRpc(firstMessage.params[1] as MessagePort, commandMap)
  }
  return createSmallRpc(global, commandMap)
}
