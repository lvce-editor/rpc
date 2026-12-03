interface IpcModule<RawIpc, WrappedIpc, Options> {
  readonly listen: (options: Options) => RawIpc | Promise<RawIpc>
  readonly signal?: (rawIpc: RawIpc) => void
  readonly wrap: (rawIpc: RawIpc) => WrappedIpc
}

export const listen = async <RawIpc, WrappedIpc, Options>(
  module: IpcModule<RawIpc, WrappedIpc, Options>,
  options?: Options,
): Promise<WrappedIpc> => {
  const rawIpc = await module.listen(options as Options)
  if (module.signal) {
    module.signal(rawIpc)
  }
  return module.wrap(rawIpc)
}
