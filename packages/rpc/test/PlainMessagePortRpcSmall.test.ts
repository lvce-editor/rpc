import { expect, test } from '@jest/globals'
import { create } from '../src/parts/PlainMessagePortRpcSmall/PlainMessagePortRpcSmall.ts'

test('create', async () => {
  const { port1, port2 } = new MessageChannel()
  const rpc1 = await create({ commandMap: {}, messagePort: port1 })
  const rpc2 = await create({ commandMap: { echo: (value: string) => value }, messagePort: port2 })
  expect(await rpc1.invoke('echo', 'hello')).toBe('hello')
  await rpc1.dispose()
  await rpc2.dispose()
})
