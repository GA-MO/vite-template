import { describe, expect, it } from 'vitest'
import { formatUpdated, notePageSchema, notesSearchSchema } from './notes'

const validNote = {
  id: '0b5c3f86-6d3a-4f43-9a52-2a0e0c8a5f11',
  title: 'Groceries',
  body: 'Milk, eggs, rice',
  createdAt: '2026-12-01T08:30:00.000Z',
  updatedAt: '2026-12-02T09:00:00Z'
}

function parseOne(overrides: Record<string, unknown>) {
  return notePageSchema.safeParse({ items: [{ ...validNote, ...overrides }] })
}

describe('notePageSchema', () => {
  it('turns the timestamps into dates', () => {
    const parsed = notePageSchema.parse({ items: [validNote], nextCursor: 'AAAA' })
    expect(parsed.items[0]?.updatedAt).toEqual(new Date('2026-12-02T09:00:00Z'))
    expect(parsed.nextCursor).toBe('AAAA')
  })

  it('accepts the last page, which has no cursor, and an empty page', () => {
    expect(notePageSchema.safeParse({ items: [validNote] }).success).toBe(true)
    expect(notePageSchema.safeParse({ items: [] }).success).toBe(true)
  })

  it.each([
    ['an empty title', { title: '' }],
    ['an empty body', { body: '' }],
    ['a timestamp with an offset', { updatedAt: '2026-12-02T16:00:00+07:00' }],
    ['a very long title', { title: 'Long '.repeat(2000) }]
  ])('accepts %s', (_, overrides) => {
    expect(parseOne(overrides).success).toBe(true)
  })

  it.each([
    ['an id that is not a UUID', { id: 'note-1' }],
    ['a numeric id', { id: 42 }],
    ['a missing title', { title: undefined }],
    ['a null body', { body: null }],
    ['a date without time', { createdAt: '2026-12-01' }],
    ['an impossible date', { updatedAt: '2026-13-45T10:00:00Z' }],
    ['a human date', { updatedAt: 'yesterday' }],
    ['an epoch number', { createdAt: 1764577800000 }]
  ])('rejects %s', (_, overrides) => {
    expect(parseOne(overrides).success).toBe(false)
  })

  it('rejects duplicate ids', () => {
    expect(notePageSchema.safeParse({ items: [validNote, validNote] }).success).toBe(false)
  })

  it.each([
    ['an empty cursor', { items: [], nextCursor: '' }],
    ['a numeric cursor', { items: [], nextCursor: 42 }],
    ['no items', {}],
    ['items as an object', { items: {} }],
    ['null', null],
    ['an array', []]
  ])('rejects a page with %s', (_, body) => {
    expect(notePageSchema.safeParse(body).success).toBe(false)
  })
})

describe('notesSearchSchema', () => {
  it.each([
    [{ state: 'empty' }, { state: 'empty' }],
    [{ state: 'nonsense' }, { state: undefined }],
    [{}, { state: undefined }]
  ])('reads %o as %o', (search, expected) => {
    expect(notesSearchSchema.parse(search)).toEqual(expected)
  })
})

describe('formatUpdated', () => {
  it('writes a short English date', () => {
    expect(formatUpdated(new Date(2026, 11, 2))).toBe('Dec 2, 2026')
  })
})
