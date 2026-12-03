interface MockWebSocketRpcResult {
  readonly dispose: () => void
}

export const mockWebSocketRpc = (): MockWebSocketRpcResult => {
  const originalLocation = globalThis.location
  const originalWebSocket = globalThis.WebSocket

  globalThis.location = {} as typeof globalThis.location
  const MockWebSocket = class {
    addEventListener(event: string, fn: () => void): void {
      if (event === 'open') {
        fn()
      }
    }
    removeEventListener(): void {}
  }
  globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket
  return {
    dispose(): void {
      globalThis.location = originalLocation
      globalThis.WebSocket = originalWebSocket
    },
  }
}
