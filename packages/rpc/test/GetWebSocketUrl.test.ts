import { expect, test } from '@jest/globals'
import * as GetWebSocketUrl from '../src/parts/GetWebSocketUrl/GetWebSocketUrl.ts'

test.each([
  {
    expected: 'ws://localhost:3000/websocket/test-process',
    host2: 'localhost:3000',
    name: 'getWebSocketUrl - with http protocol',
    protocol2: 'http:',
  },
  {
    expected: 'wss://example.com/websocket/test-process',
    host2: 'example.com',
    name: 'getWebSocketUrl - with https protocol',
    protocol2: 'https:',
  },
  {
    expected: 'ws://localhost:8080/websocket/test-process',
    host2: 'localhost:8080',
    name: 'getWebSocketUrl - with custom port',
    protocol2: 'http:',
  },
] as const)('$name', ({ expected, host2, protocol2 }) => {
  const processId = 'test-process'
  const host = host2
  const protocol = protocol2
  const url = GetWebSocketUrl.getWebSocketUrl(processId, host, protocol)
  expect(url).toBe(expected)
})
