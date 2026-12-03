import * as HandleMessage from '../HandleMessage/HandleMessage.ts'

type RegisterListener = (event: string, listener: typeof HandleMessage.handleMessage) => void

export const handleIpc = (ipc: object): void => {
  if ('addEventListener' in ipc) {
    ;(ipc.addEventListener as RegisterListener)('message', HandleMessage.handleMessage)
  } else if ('on' in ipc) {
    // deprecated
    ;(ipc.on as RegisterListener)('message', HandleMessage.handleMessage)
  }
}

export const unhandleIpc = (ipc: object): void => {
  if ('removeEventListener' in ipc) {
    ;(ipc.removeEventListener as RegisterListener)('message', HandleMessage.handleMessage)
  } else {
    // deprecated
    const legacy = ipc as { onmessage: typeof HandleMessage.handleMessage | null }
    legacy.onmessage = null
  }
}
