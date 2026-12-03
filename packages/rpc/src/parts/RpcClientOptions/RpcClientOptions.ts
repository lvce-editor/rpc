export interface RpcClientOptions {
  readonly commandMap?: Readonly<Record<string, unknown>>
  readonly [key: string]: unknown
}
