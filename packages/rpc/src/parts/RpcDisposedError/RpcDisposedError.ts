export class RpcDisposedError extends Error {
  constructor(method: string) {
    super(`Rpc was disposed before ${method} received a response`)
    this.name = 'RpcDisposedError'
  }
}
