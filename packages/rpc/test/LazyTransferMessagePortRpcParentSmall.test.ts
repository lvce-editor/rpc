/* eslint-disable n/no-unsupported-features/es-syntax */
import { expect, test } from '@jest/globals'
import { createSmallRpc } from '../src/parts/CreateSmallRpc/CreateSmallRpc.ts'
import { create } from '../src/parts/LazyTransferMessagePortRpcParentSmall/LazyTransferMessagePortRpcParentSmall.ts'

test('creates message port lazily on first use', async () => {
  const sent: MessagePort[] = []
  const rpc = await create({
    commandMap: { parentCommand: () => 'parent' },
    async send(port) {
      sent.push(port)
      createSmallRpc(port, { childCommand: (value: number) => value + 1 })
    },
  })
  expect(sent).toHaveLength(0)
  expect(await rpc.invoke('childCommand', 1)).toBe(2)
  expect(await rpc.invokeAndTransfer('childCommand', 2)).toBe(3)
  expect(sent).toHaveLength(1)
  await rpc.dispose()
  sent[0].close()
})

test('send', async () => {
  const { promise: notification, resolve: resolveNotification } = Promise.withResolvers<unknown>()
  const ports: MessagePort[] = []
  const rpc = await create({
    commandMap: {},
    async send(port) {
      ports.push(port)
      createSmallRpc(port, { notify: resolveNotification })
    },
  })
  rpc.send('notify', 1)
  expect(await notification).toBe(1)
  await rpc.dispose()
  ports[0].close()
})

test('error from send', async () => {
  const rpc = await create({
    commandMap: {},
    async send() {
      throw new Error('Send failed')
    },
  })
  await expect(rpc.invoke('x')).rejects.toThrow('Send failed')
})
