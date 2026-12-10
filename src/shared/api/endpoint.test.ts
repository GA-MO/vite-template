import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import * as z from 'zod/mini'
import { RequestError } from '../lib/fetchJson'
import { endpointsFor, EndpointInputError } from './endpoint'

interface Json<Body> {
  headers: { [name: string]: unknown }
  content: { 'application/json': Body }
}

interface NoContent {
  headers: { [name: string]: unknown }
  content?: never
}

interface WireNote {
  id: string
  title: string
  body: string
  createdAt: string
  updatedAt: string
}

interface Problem {
  title: string
  status: number
}

interface FixturePaths {
  '/notes': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never }
    get: {
      parameters: {
        query?: { cursor?: string; limit?: number; tag?: string[] }
        header?: never
        path?: never
        cookie?: never
      }
      requestBody?: never
      responses: { 200: Json<{ items: WireNote[]; nextCursor?: string }>; 422: Json<Problem> }
    }
    put?: never
    post: {
      parameters: { query?: never; header?: never; path?: never; cookie?: never }
      requestBody: { content: { 'application/json': { title: string; body?: string } } }
      responses: { 201: Json<WireNote>; 422: Json<Problem> }
    }
    delete?: never
    patch?: never
  }
  '/notes/{id}': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never }
    get: {
      parameters: { query?: never; header?: never; path: { id: string }; cookie?: never }
      requestBody?: never
      responses: { 200: Json<WireNote>; 404: Json<Problem> }
    }
    put?: never
    post?: never
    delete: {
      parameters: { query?: never; header?: never; path: { id: string }; cookie?: never }
      requestBody?: never
      responses: { 204: NoContent; 404: Json<Problem> }
    }
    patch?: never
  }
}

const endpoint = endpointsFor<FixturePaths>()

const NOTE = {
  id: '0b5c3f86-6d3a-4f43-9a52-2a0e0c8a5f11',
  title: 'Groceries',
  body: 'Milk, eggs, rice',
  createdAt: '2026-12-01T08:30:00.000Z',
  updatedAt: '2026-12-02T09:00:00.000Z'
}

const noteSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdAt: z.pipe(
    z.iso.datetime(),
    z.transform((value) => new Date(value))
  ),
  updatedAt: z.string()
})

const pageSchema = z.object({
  items: z.array(noteSchema),
  nextCursor: z.optional(z.string())
})

const listNotes = endpoint({ method: 'get', path: '/notes', response: pageSchema })
const getNote = endpoint({ method: 'get', path: '/notes/{id}', response: noteSchema })
const createNote = endpoint({ method: 'post', path: '/notes', response: noteSchema })
const deleteNote = endpoint({ method: 'delete', path: '/notes/{id}', response: z.undefined() })

function misuses() {
  // @ts-expect-error the path has no {id}
  void getNote({})
  // @ts-expect-error limit is a number in the document
  void listNotes({ query: { limit: '20' } })
  // @ts-expect-error title is required in the request body
  void createNote({ body: { body: 'no title' } })
  // @ts-expect-error /notes has no PATCH
  endpoint({ method: 'patch', path: '/notes', response: noteSchema })
  // @ts-expect-error /projects is not in the document
  endpoint({ method: 'get', path: '/projects', response: noteSchema })
  const strictCursor = z.object({ items: z.array(noteSchema), nextCursor: z.string() })
  // @ts-expect-error nextCursor is optional in the document, so the schema must allow it missing
  endpoint({ method: 'get', path: '/notes', response: strictCursor })
  // @ts-expect-error id is a string in the document
  endpoint({ method: 'get', path: '/notes/{id}', response: z.object({ id: z.number() }) })
}

interface Sent {
  url: string
  method: string | undefined
  body: unknown
  contentType: string | null
}

function respondWith(body: BodyInit | null, init?: ResponseInit) {
  const sent: Sent[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, request: RequestInit = {}) => {
      sent.push({
        url,
        method: request.method,
        body: typeof request.body === 'string' ? JSON.parse(request.body) : request.body,
        contentType: new Headers(request.headers).get('content-type')
      })
      return Promise.resolve(new Response(body, init))
    })
  )
  return sent
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('endpoint types', () => {
  it('derives input and output from the OpenAPI document and the schema', () => {
    expectTypeOf(getNote).parameter(0).toEqualTypeOf<{
      path: { id: string }
      signal?: AbortSignal | undefined
    }>()
    expectTypeOf(getNote).returns.resolves.toHaveProperty('createdAt').toEqualTypeOf<Date>()
    expectTypeOf(deleteNote).returns.resolves.toEqualTypeOf<undefined>()
  })

  it('rejects calls and schemas that do not match the document', () => {
    expectTypeOf(misuses).toBeFunction()
  })
})

describe('endpoint requests', () => {
  it('fills path parameters, encodes them and parses the response', async () => {
    const sent = respondWith(JSON.stringify(NOTE))
    const note = await getNote({ path: { id: 'a b/c?' } })
    expect(sent[0]?.url).toBe('/backend/notes/a%20b%2Fc%3F')
    expect(sent[0]?.method).toBe('GET')
    expect(note.createdAt).toEqual(new Date('2026-12-01T08:30:00.000Z'))
  })

  it('writes query parameters and skips the ones left undefined', async () => {
    const sent = respondWith(JSON.stringify({ items: [] }))
    await listNotes({ query: { limit: 20, cursor: undefined } })
    await listNotes()
    expect(sent.map((request) => request.url)).toEqual([
      '/backend/notes?limit=20',
      '/backend/notes'
    ])
  })

  it('sends the body as JSON', async () => {
    const sent = respondWith(JSON.stringify(NOTE), { status: 201 })
    await createNote({ body: { title: 'Groceries' } })
    expect(sent[0]).toMatchObject({
      method: 'POST',
      body: { title: 'Groceries' },
      contentType: 'application/json'
    })
  })

  it('resolves a 204 response with no body', async () => {
    respondWith(null, { status: 204 })
    await expect(deleteNote({ path: { id: NOTE.id } })).resolves.toBeUndefined()
  })

  it('rejects a response that does not match the schema with a readable cause', async () => {
    respondWith(JSON.stringify({ ...NOTE, createdAt: 'yesterday' }))
    const error: unknown = await getNote({ path: { id: NOTE.id } }).catch(
      (caught: unknown) => caught
    )
    expect(error).toBeInstanceOf(RequestError)
    if (!(error instanceof RequestError) || !(error.cause instanceof z.core.$ZodError))
      throw new Error('expected a zod error as the cause')
    expect(z.prettifyError(error.cause)).toContain('createdAt')
  })

  it.each([
    ['an empty id', () => getNote({ path: { id: '' } })],
    ['a dot-dot id that would climb the path', () => getNote({ path: { id: '..' } })],
    ['a dot id', () => getNote({ path: { id: '.' } })],
    // @ts-expect-error a careless caller forgets the path
    ['no path object', () => getNote({})],
    // @ts-expect-error a careless caller passes an object as the id
    ['an object as the id', () => getNote({ path: { id: { nested: true } } })],
    ['NaN as a query value', () => listNotes({ query: { limit: Number.NaN } })],
    ['Infinity as a query value', () => listNotes({ query: { limit: Number.POSITIVE_INFINITY } })],
    // @ts-expect-error a careless caller passes an object as a query value
    ['an object as a query value', () => listNotes({ query: { limit: { page: 2 } } })],
    // @ts-expect-error a careless caller passes null as a query value
    ['null as a query value', () => listNotes({ query: { limit: null } })]
  ])('refuses %s before sending', async (_, call) => {
    const sent = respondWith(JSON.stringify(NOTE))
    await expect(call()).rejects.toBeInstanceOf(EndpointInputError)
    expect(sent).toEqual([])
  })

  it('names the endpoint and the field in the input error', async () => {
    respondWith(JSON.stringify({ items: [] }))
    await expect(listNotes({ query: { limit: Number.NaN } })).rejects.toThrow(
      /GET \/notes: .*limit/s
    )
  })

  it('repeats a query parameter for each array item', async () => {
    const sent = respondWith(JSON.stringify({ items: [] }))
    await listNotes({ query: { tag: ['a', 'b&c'] } })
    expect(sent[0]?.url).toBe('/backend/notes?tag=a&tag=b%26c')
  })
})
