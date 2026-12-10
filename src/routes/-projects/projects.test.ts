import { describe, expect, it } from 'vitest'
import fixture from '../../../public/api/projects.json'
import { formatShortDate } from '../../shared/lib/formatShortDate'
import {
  filterProjects,
  projectsResponseSchema,
  projectsSearchSchema,
  summarizeProjects,
  type Project
} from './projects'

const validInput = {
  id: 'prj_1',
  name: 'Atlas',
  client: 'Northwind',
  owner: 'Priya Raman',
  status: 'on_track',
  progress: 40,
  dueDate: '2027-01-15'
}

const valid: Project = { ...validInput, status: 'on_track', dueDate: new Date(2027, 0, 15) }

function parseOne(overrides: Record<string, unknown>) {
  return projectsResponseSchema.safeParse({ projects: [{ ...validInput, ...overrides }] })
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
    expect(projectsResponseSchema.safeParse({ projects: [validInput, validInput] }).success).toBe(
      false
    )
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
  it('counts active, on track and behind', () => {
    const statuses = ['on_track', 'on_track', 'at_risk', 'blocked', 'done'] as const
    const projects = statuses.map((status, index) => ({ ...valid, id: String(index), status }))
    expect(summarizeProjects(projects)).toEqual({ active: 4, onTrack: 2, behind: 2 })
  })

  it('returns zeros for no projects', () => {
    expect(summarizeProjects([])).toEqual({ active: 0, onTrack: 0, behind: 0 })
  })
})

describe('dueDate', () => {
  it('parses to local midnight so the calendar day is kept', () => {
    const { projects } = projectsResponseSchema.parse({
      projects: [{ ...validInput, dueDate: '2027-01-01' }]
    })
    expect(projects.map((project) => formatShortDate(project.dueDate))).toEqual(['Jan 1, 2027'])
  })
})
