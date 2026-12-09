import { describe, expect, it } from 'vitest'
import fixture from '../../../public/api/projects.json'
import {
  filterProjects,
  formatDueDate,
  projectsResponseSchema,
  projectsSearchSchema,
  summarizeProjects,
  type Project
} from './projects'

const valid = {
  id: 'prj_1',
  name: 'Atlas',
  client: 'Northwind',
  owner: 'Priya Raman',
  status: 'on_track',
  progress: 40,
  dueDate: '2027-01-15'
} satisfies Project

function parseOne(overrides: Record<string, unknown>) {
  return projectsResponseSchema.safeParse({ projects: [{ ...valid, ...overrides }] })
}

describe('projectsResponseSchema', () => {
  it('accepts the sample data shipped in public/api', () => {
    expect(projectsResponseSchema.safeParse(fixture).success).toBe(true)
  })

  it('accepts an empty list', () => {
    expect(projectsResponseSchema.safeParse({ projects: [] }).success).toBe(true)
  })

  it.each([
    ['negative progress', { progress: -1 }],
    ['progress over 100', { progress: 101 }],
    ['progress as a string', { progress: '40' }],
    ['an impossible date', { dueDate: '2027-13-45' }],
    ['a date with time', { dueDate: '2027-01-15T10:00:00Z' }],
    ['an unknown status', { status: 'paused' }],
    ['a blank name', { name: '   ' }],
    ['a missing owner', { owner: undefined }]
  ])('rejects %s', (_, overrides) => {
    expect(parseOne(overrides).success).toBe(false)
  })

  it('accepts fractional progress', () => {
    expect(parseOne({ progress: 42.5 }).success).toBe(true)
  })

  it('rejects duplicate ids', () => {
    expect(projectsResponseSchema.safeParse({ projects: [valid, valid] }).success).toBe(false)
  })

  it.each([null, [], 'projects', { projects: null }])('rejects a body of %o', (body) => {
    expect(projectsResponseSchema.safeParse(body).success).toBe(false)
  })
})

describe('projectsSearchSchema', () => {
  it.each([
    [{}, { q: undefined, state: undefined }],
    [
      { q: 'atlas', state: 'error' },
      { q: 'atlas', state: 'error' }
    ],
    [{ q: 123 }, { q: '123', state: undefined }],
    [
      { q: { nested: true }, state: 'explode' },
      { q: undefined, state: undefined }
    ]
  ])('reads %o as %o', (input, expected) => {
    expect(projectsSearchSchema.parse(input)).toEqual(expected)
  })
})

describe('filterProjects', () => {
  const projects: Project[] = [
    { ...valid, id: 'a', name: 'Atlas billing', client: 'Northwind', owner: 'Priya Raman' },
    { ...valid, id: 'b', name: 'Harbor portal', client: 'Bluewater', owner: 'Daniel Okafor' },
    { ...valid, id: 'c', name: 'ระบบจองห้อง', client: 'บริษัท ตัวอย่าง', owner: 'สมชาย ใจดี' }
  ]

  it.each([
    ['', ['a', 'b', 'c']],
    ['   ', ['a', 'b', 'c']],
    ['ATLAS', ['a']],
    ['  bluewater ', ['b']],
    ['okafor', ['b']],
    ['ห้อง', ['c']],
    ['zzz', []]
  ])('matches %o', (query, ids) => {
    expect(filterProjects(projects, query).map((project) => project.id)).toEqual(ids)
  })
})

describe('summarizeProjects', () => {
  it('counts active, on track and needs attention', () => {
    const statuses = ['on_track', 'on_track', 'at_risk', 'blocked', 'done'] as const
    const projects = statuses.map((status, index) => ({ ...valid, id: String(index), status }))
    expect(summarizeProjects(projects)).toEqual({ active: 4, onTrack: 2, needsAttention: 2 })
  })

  it('returns zeros for no projects', () => {
    expect(summarizeProjects([])).toEqual({ active: 0, onTrack: 0, needsAttention: 0 })
  })
})

describe('formatDueDate', () => {
  it('formats in local time without shifting the day', () => {
    expect(formatDueDate('2027-01-01')).toBe('Jan 1, 2027')
  })
})
