import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { apiTypes, OUTPUT_FILE, parseSource, SpecError } from './apiTypes'

const SPEC = {
  openapi: '3.1.0',
  info: { title: 'Fixture', version: '1.0.0' },
  paths: {
    '/notes': {
      get: {
        operationId: 'listNotes',
        responses: {
          '200': {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { items: { type: 'array', items: { type: 'string' } } },
                  required: ['items']
                }
              }
            }
          }
        }
      }
    }
  }
}

const YAML_SPEC = `openapi: 3.0.3
info:
  title: Fixture
  version: 1.0.0
paths:
  /health:
    get:
      responses:
        "200":
          description: OK
`

const ROUTES: Record<string, { status: number; type: string; body: string }> = {
  '/openapi.json': { status: 200, type: 'application/json', body: JSON.stringify(SPEC) },
  '/openapi.yaml': { status: 200, type: 'application/yaml', body: YAML_SPEC },
  '/docs': { status: 200, type: 'text/html', body: '<!doctype html><title>Docs</title>' },
  '/split/openapi.json': {
    status: 200,
    type: 'application/json',
    body: JSON.stringify({
      ...SPEC,
      paths: {
        '/items': {
          get: {
            responses: {
              '200': {
                description: 'OK',
                content: { 'application/json': { schema: { $ref: './item.json' } } }
              }
            }
          }
        }
      }
    })
  },
  '/split/item.json': {
    status: 200,
    type: 'application/json',
    body: JSON.stringify({
      type: 'object',
      properties: { sku: { type: 'string' } },
      required: ['sku']
    })
  },
  '/broken': { status: 200, type: 'application/json', body: '{"openapi": "3.1.0",' }
}

let dir: string
let server: Server
let origin: string

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'api-types-'))
  await writeFile(path.join(dir, 'openapi.json'), JSON.stringify(SPEC))
  await writeFile(path.join(dir, 'openapi.yaml'), YAML_SPEC)
  server = createServer((request, response) => {
    const route = ROUTES[request.url ?? '']
    response.writeHead(route?.status ?? 404, { 'content-type': route?.type ?? 'text/plain' })
    response.end(route?.body ?? 'Not found')
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = addressOf(server)
  origin = `http://127.0.0.1:${port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await rm(dir, { recursive: true, force: true })
})

function addressOf(listening: Server): AddressInfo {
  const address = listening.address()
  if (address === null || typeof address === 'string') throw new Error('server is not on TCP')
  return address
}

async function generate(args: string[]): Promise<string> {
  const root = await mkdtemp(path.join(dir, 'root-'))
  const { file } = await apiTypes(args, dir, root)
  expect(file).toBe(path.join(root, OUTPUT_FILE))
  return readFile(file, 'utf8')
}

async function problemWith(args: string[]): Promise<string> {
  const error: unknown = await apiTypes(args, dir, dir).catch((caught: unknown) => caught)
  if (!(error instanceof SpecError)) throw new Error(`Expected SpecError, got ${String(error)}`)
  return error.message
}

async function writeFixture(name: string, content: string): Promise<string> {
  const file = path.join(dir, name)
  await writeFile(file, content)
  return file
}

describe('parseSource', () => {
  it('reads http and https URLs as URLs', () => {
    expect(parseSource(['https://api.example.com/openapi.json'], '/work')).toEqual({
      kind: 'url',
      url: new URL('https://api.example.com/openapi.json')
    })
  })

  it('resolves a relative path against the working folder', () => {
    expect(parseSource(['api/openapi.json'], '/work')).toEqual({
      kind: 'file',
      path: '/work/api/openapi.json'
    })
  })

  it('expands a quoted ~ to the home folder', () => {
    expect(parseSource(['~/openapi.json'], '/work')).toEqual({
      kind: 'file',
      path: path.join(homedir(), 'openapi.json')
    })
  })

  it.each([
    ['no argument', [], /Pass the backend's OpenAPI document/],
    ['a blank argument', ['  '], /Pass the backend's OpenAPI document/],
    ['two arguments', ['a.json', 'b.json'], /Pass one OpenAPI document, got 2/],
    ['an ftp URL', ['ftp://example.com/openapi.json'], /Only http and https URLs work/],
    ['a file URL', ['file:///tmp/openapi.json'], /Only http and https URLs work/],
    ['a malformed URL', ['http://exa mple.com/openapi.json'], /is not a valid URL/]
  ])('explains %s with the usage line', (_, args, message) => {
    expect(() => parseSource(args, '/work')).toThrow(message)
    expect(() => parseSource(args, '/work')).toThrow(/Usage: bun run api:types/)
  })
})

describe('apiTypes', () => {
  it('writes types for every path in a local JSON document', async () => {
    const output = await generate(['openapi.json'])
    expect(output).toMatch(/^\/\*\*\n \* Generated by `bun run api:types`/)
    expect(output).toContain('export interface paths')
    expect(output).toContain('"/notes"')
    expect(output).toContain('items: string[]')
  })

  it('writes the same file from a URL', async () => {
    const fromFile = await generate(['openapi.json'])
    const fromUrl = await generate([`${origin}/openapi.json`])
    expect(fromUrl).toBe(fromFile)
  })

  it('resolves a relative $ref against the URL it fetched', async () => {
    expect(await generate([`${origin}/split/openapi.json`])).toContain('sku: string')
  })

  it('reads YAML from a .yaml file and from a YAML response', async () => {
    expect(await generate(['openapi.yaml'])).toContain('"/health"')
    expect(await generate([`${origin}/openapi.yaml`])).toContain('"/health"')
  })

  it('reports a missing file with what to do next', async () => {
    const message = await problemWith(['missing/openapi.json'])
    expect(message).toBe(
      `No file at ${path.join(dir, 'missing/openapi.json')}. Check the path, or pass the URL your backend serves the document at, such as http://localhost:3000/openapi/json.`
    )
  })

  it('reports a folder instead of a file', async () => {
    await mkdir(path.join(dir, 'api'), { recursive: true })
    expect(await problemWith(['api'])).toMatch(/is a folder\. Pass the openapi\.json file inside/)
  })

  it.each([
    ['broken JSON', '{"openapi": "3.1.0",', /is not valid JSON \(.+\)\. Export it again/],
    ['an empty file', '', /is empty\. Export the OpenAPI document again/],
    ['whitespace only', '  \n ', /is empty/],
    ['an HTML page', '<!doctype html><html></html>', /is an HTML page, not an OpenAPI document/],
    ['a JSON array', '[]', /is JSON but not an OpenAPI document: expected an object/],
    ['JSON null', 'null', /expected an object/],
    ['a JSON string', '"openapi"', /expected an object/],
    ['another JSON file', '{"name": "my-app"}', /has no "openapi" version field/],
    ['a numeric version', '{"openapi": 3.1}', /has no "openapi" version field/],
    [
      'Swagger 2.0',
      '{"swagger": "2.0", "paths": {}}',
      /is Swagger 2\.0\. Export OpenAPI 3\.0 or 3\.1/
    ],
    ['OpenAPI 4', '{"openapi": "4.0.0", "paths": {}}', /is OpenAPI 4\.0\.0\. This command reads/],
    ['OpenAPI 3.2', '{"openapi": "3.2.0", "paths": {}}', /is OpenAPI 3\.2\.0/],
    [
      'a broken $ref',
      JSON.stringify({
        openapi: '3.1.0',
        info: { title: 'x', version: '1' },
        paths: {
          '/a': {
            get: {
              responses: {
                '200': {
                  description: 'OK',
                  content: { 'application/json': { schema: { $ref: '#/components/schemas/Gone' } } }
                }
              }
            }
          }
        }
      }),
      /is not a valid OpenAPI document: Can.t resolve \$ref/
    ]
  ])('rejects %s with a message, not a stack trace', async (_, content, message) => {
    const file = await writeFixture('bad.json', content)
    expect(await problemWith([file])).toMatch(message)
  })

  it.each([
    [
      'an unreachable host',
      'http://127.0.0.1:1/openapi.json',
      /Could not reach .*Start the backend/
    ],
    ['a 404', '/missing', /answered HTTP 404\. Check the URL/],
    ['an HTML docs page', '/docs', /is an HTML page, not an OpenAPI document/],
    ['broken JSON', '/broken', /is not valid JSON/]
  ])('rejects %s from a URL with a message', async (_, url, message) => {
    expect(await problemWith([url.startsWith('/') ? origin + url : url])).toMatch(message)
  })

  it('leaves the previous file in place when generation fails', async () => {
    const root = await mkdtemp(path.join(dir, 'root-'))
    await apiTypes(['openapi.json'], dir, root)
    const before = await readFile(path.join(root, OUTPUT_FILE), 'utf8')
    await apiTypes(['missing.json'], dir, root).catch(() => undefined)
    expect(await readFile(path.join(root, OUTPUT_FILE), 'utf8')).toBe(before)
  })
})
