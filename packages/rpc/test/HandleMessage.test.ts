import { expect, jest, test } from '@jest/globals'
import * as HandleMessage from '../src/parts/HandleMessage/HandleMessage.js'

test('handleMessage - processes message event', async () => {
  const mockTarget = {
    dispose: jest.fn<() => void>(),
    send: jest.fn<(message: unknown) => void>(),
  }
  const mockEvent = {
    data: {
      jsonrpc: '2.0',
      method: 'test',
      params: [],
    },
    target: mockTarget,
  }
  await HandleMessage.handleMessage(mockEvent)
  // Basic test to ensure it runs without throwing
  expect(true).toBe(true)
})

test('handleMessage - ignores ready signal', async () => {
  await expect(HandleMessage.handleMessage({ data: 'ready' })).resolves.toBeUndefined()
})
