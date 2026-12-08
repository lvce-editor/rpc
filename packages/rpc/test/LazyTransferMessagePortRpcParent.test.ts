/* eslint-disable n/no-unsupported-features/es-syntax */
import { expect, test } from '@jest/globals'
import { create } from '../src/parts/LazyTransferMessagePortRpcParent/LazyTransferMessagePortRpcParent.ts'
import * as PlainMessagePortRpc from '../src/parts/PlainMessagePortRpc/PlainMessagePortRpc.ts'

test('create returns an rpc synchronously', () => {
  const rpc = create({
    commandMap: {},
    send: async () => {},
  })
  expect(rpc).not.toBeInstanceOf(Promise)
  expect(typeof rpc.invoke).toBe('function')
  expect(typeof rpc.invokeAndTransfer).toBe('function')
  expect(typeof rpc.send).toBe('function')
  expect(typeof rpc.dispose).toBe('function')
})

test('creates message port lazily on first use', async () => {
  const sent: MessagePort[] = []
  const rpc = create({
    commandMap: { parentCommand: () => 'parent' },
    async send(port) {
      sent.push(port)
      await PlainMessagePortRpc.create({
        commandMap: { childCommand: (value: number) => value + 1 },
        messagePort: port,
      })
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
  const rpc = create({
    commandMap: {},
    async send(port) {
      ports.push(port)
      await PlainMessagePortRpc.create({
        commandMap: { notify: resolveNotification },
        messagePort: port,
      })
    },
  })
  expect(ports).toHaveLength(0)
  rpc.send('notify', 1)
  expect(await notification).toBe(1)
  expect(ports).toHaveLength(1)
  await rpc.dispose()
  ports[0].close()
})

test('error from send rejects on first use', async () => {
  const rpc = create({
    commandMap: {},
    async send() {
      throw new Error('Send failed')
    },
  })
  await expect(rpc.invoke('x')).rejects.toThrow('Send failed')
})
