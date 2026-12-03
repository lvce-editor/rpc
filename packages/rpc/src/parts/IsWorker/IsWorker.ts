export const isWorker = (value: unknown): boolean => {
  return value instanceof Worker
}
