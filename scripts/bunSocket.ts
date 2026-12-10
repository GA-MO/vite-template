interface ServeHost {
  serve: (options: Record<string, unknown>) => unknown
}

function isServeHost(value: unknown): value is ServeHost {
  return (
    typeof value === 'object' &&
    value !== null &&
    'serve' in value &&
    typeof value.serve === 'function'
  )
}

const socketPath = process.env['VERIFY_BACKEND_SOCKET']
const bun: unknown = Reflect.get(globalThis, 'Bun')

if (socketPath && isServeHost(bun)) {
  const serve = bun.serve.bind(bun)
  bun.serve = (options) =>
    serve({
      ...Object.fromEntries(
        Object.entries(options).filter(([key]) => key !== 'port' && key !== 'hostname')
      ),
      unix: socketPath
    })
}
