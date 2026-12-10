import { describe, expect, it } from 'vitest'
import { nameFromPath, parseCommand, VerifyInputError } from './verify'

const NO_ENV = {}

function parse(line: readonly string[], env: Record<string, string | undefined> = NO_ENV) {
  return parseCommand(line, env)
}

describe('parseCommand', () => {
  it('starts on a free port with sample data by default', () => {
    expect(parse(['start'])).toEqual({
      kind: 'start',
      port: undefined,
      target: 'app',
      backend: { kind: 'sample' }
    })
  })

  it('takes the port from --port before TWIN_PORT', () => {
    expect(parse(['start'], { TWIN_PORT: '4102' })).toMatchObject({ port: 4102 })
    expect(parse(['start', '--port', '4200'], { TWIN_PORT: '4102' })).toMatchObject({ port: 4200 })
  })

  it('connects a backend by URL or by a Bun checkout', () => {
    expect(parse(['start', '--api-url', 'http://localhost:3000'])).toMatchObject({
      backend: { kind: 'url', url: 'http://localhost:3000' }
    })
    expect(parse(['start', '--bun-backend', '/srv/api'])).toMatchObject({
      backend: { kind: 'bun', dir: '/srv/api' }
    })
  })

  it('records API_URL from the environment as the backend it proxies to', () => {
    expect(parse(['start'], { API_URL: 'http://localhost:4000' })).toMatchObject({
      backend: { kind: 'url', url: 'http://localhost:4000' }
    })
    expect(
      parse(['start', '--api-url', 'http://localhost:5000'], { API_URL: 'http://localhost:4000' })
    ).toMatchObject({ backend: { kind: 'url', url: 'http://localhost:5000' } })
    expect(parse(['start', '--storybook'], { API_URL: 'http://localhost:4000' })).toMatchObject({
      backend: { kind: 'sample' }
    })
    expect(parse(['start'], { API_URL: '' })).toMatchObject({ backend: { kind: 'sample' } })
    expect(() => parse(['start'], { API_URL: 'localhost:4000' })).toThrow(/API_URL must be/)
  })

  it('starts Storybook', () => {
    expect(parse(['start', '--storybook'])).toMatchObject({ target: 'storybook' })
  })

  it('keeps shot steps in the order given', () => {
    expect(
      parse([
        'shot',
        '/?q=x',
        '--wait',
        'All projects',
        '--fill',
        'Search projects=atlas=1',
        '--click',
        'Clear search'
      ])
    ).toEqual({
      kind: 'shot',
      port: undefined,
      path: '/?q=x',
      name: 'q-x',
      widths: [375, 768, 1280],
      steps: [
        { kind: 'wait', text: 'All projects' },
        { kind: 'fill', label: 'Search projects', value: 'atlas=1' },
        { kind: 'click', name: 'Clear search' }
      ]
    })
  })

  it('drops repeated widths', () => {
    expect(parse(['shot', '/', '--widths', '375, 375,1280'])).toMatchObject({ widths: [375, 1280] })
  })

  it('throws VerifyInputError so the CLI prints only the message', () => {
    expect(() => parse(['start', '--port', '80'])).toThrow(VerifyInputError)
  })

  it.each([
    [[], /Pass a command/],
    [['launch'], /Unknown command "launch"/],
    [['stop', '--api-url', 'http://x'], /"stop" does not take --api-url/],
    [['start', '--port'], /--port needs a value/],
    [['start', '--port', '--storybook'], /--port needs a value/],
    [['start', '--port', '4100', '--port', '4200'], /Pass --port once/],
    [['start', 'extra'], /takes no arguments/],
    [['doctor', 'now'], /takes no arguments/]
  ])('rejects the command line %j', (line, message) => {
    expect(() => parse(line)).toThrow(message)
  })

  it.each(['', ' ', '0', '-1', '80', '4102.5', '1e4', '65536', '999999999999', 'abc', '0x1000'])(
    'rejects the port "%s"',
    (port) => {
      expect(() => parse(['start', '--port', port])).toThrow(/--port must be/)
    }
  )

  it('names TWIN_PORT when the environment holds a bad port', () => {
    expect(() => parse(['start'], { TWIN_PORT: 'auto' })).toThrow(/TWIN_PORT must be/)
  })

  it.each(['ftp://host', 'localhost:3000', 'unix:/tmp/api.sock', ''])(
    'rejects the API URL "%s"',
    (url) => {
      expect(() => parse(['start', '--api-url', url])).toThrow(
        /--api-url must be an http or https URL/
      )
    }
  )

  it('rejects two backends and a backend for Storybook', () => {
    expect(() =>
      parse(['start', '--api-url', 'http://localhost:3000', '--bun-backend', '.'])
    ).toThrow(/not both/)
    expect(() => parse(['start', '--storybook', '--api-url', 'http://localhost:3000'])).toThrow(
      /Storybook does not/
    )
    expect(() => parse(['start', '--bun-backend', ' '])).toThrow(/--bun-backend needs a directory/)
    expect(() =>
      parse(['start', '--bun-backend', ''], { API_URL: 'http://localhost:4000' })
    ).toThrow(/--bun-backend needs a directory/)
  })

  it.each([
    [['shot'], /Pass one path/],
    [['shot', '/', '/notes'], /Pass one path/],
    [['shot', 'notes'], /Pass a path on this app/],
    [['shot', 'https://example.com/'], /Pass a path on this app/],
    [['shot', '//example.com/x'], /Pass a path on this app/],
    [['shot', '//'], /Pass a path on this app/],
    [['shot', '///'], /Pass a path on this app/],
    [['shot', '/\\'], /Pass a path on this app/],
    [['shot', '//:99999/x'], /Pass a path on this app/],
    [['shot', '/\\example.com/x'], /Pass a path on this app/],
    [['shot', '/\\\\example.com'], /Pass a path on this app/],
    [['shot', '/', '--widths', ''], /--widths takes whole numbers/],
    [['shot', '/', '--widths', '375,abc'], /--widths takes whole numbers/],
    [['shot', '/', '--widths', '-375'], /--widths takes whole numbers/],
    [['shot', '/', '--widths', '320.5'], /--widths takes whole numbers/],
    [['shot', '/', '--widths', '0'], /from 240 to 3840/],
    [['shot', '/', '--widths', '100000'], /from 240 to 3840/],
    [['shot', '/', '--name', '../escape'], /--name takes lowercase/],
    [['shot', '/', '--name', 'Notes Error'], /--name takes lowercase/],
    [['shot', '/', '--name', 'x'.repeat(65)], /--name takes lowercase/],
    [['shot', '/', '--wait', ' '], /--wait needs non-empty text/],
    [['shot', '/', '--fill', 'no separator'], /--fill takes LABEL=VALUE/],
    [['shot', '/', '--fill', '=value'], /--fill takes LABEL=VALUE/]
  ])('rejects the shot %j', (line, message) => {
    expect(() => parse(line)).toThrow(message)
  })
})

describe('nameFromPath', () => {
  it.each([
    ['/', 'home'],
    ['/notes', 'notes'],
    ['/notes?state=error', 'notes-state-error'],
    ['/%2e%2e/../etc', '2e-2e-etc'],
    [`/${'a'.repeat(100)}`, 'a'.repeat(64)]
  ])('names %s as %s', (target, name) => {
    expect(nameFromPath(target)).toBe(name)
  })
})
