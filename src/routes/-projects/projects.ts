import { queryOptions } from '@tanstack/react-query'
import * as z from 'zod/mini'
import { fetchJson } from '../../shared/lib/fetchJson'
import { previewStateSchema, simulatePreview, type PreviewState } from '../../shared/lib/preview'

export const PROJECT_STATUS = {
  on_track: { label: 'On track', tone: 'bg-success-soft text-success' },
  at_risk: { label: 'At risk', tone: 'bg-warning-soft text-warning' },
  blocked: { label: 'Blocked', tone: 'bg-danger-soft text-danger' },
  done: { label: 'Done', tone: 'bg-surface-muted text-fg-muted' }
} as const

const projectStatusSchema = z.enum(['on_track', 'at_risk', 'blocked', 'done'])

const requiredText = z.string().check(z.trim(), z.minLength(1))

const projectSchema = z.object({
  id: requiredText,
  name: requiredText,
  client: requiredText,
  owner: requiredText,
  status: projectStatusSchema,
  progress: z.number().check(z.gte(0), z.lte(100)),
  dueDate: z.pipe(
    z.iso.date(),
    z.transform((isoDate) => new Date(`${isoDate}T00:00:00`))
  )
})

export const projectsResponseSchema = z.object({
  projects: z.array(projectSchema).check(
    z.refine(
      (projects) => new Set(projects.map((project) => project.id)).size === projects.length,
      {
        message: 'Project ids must be unique'
      }
    )
  )
})

export type Project = z.output<typeof projectSchema>
export type ProjectStatus = z.infer<typeof projectStatusSchema>

export const projectsSearchSchema = z.object({
  q: z.catch(z.optional(z.union([z.string(), z.pipe(z.number(), z.transform(String))])), undefined),
  state: z.catch(z.optional(previewStateSchema), undefined)
})

export const PROJECTS_URL = '/api/projects.json'

export async function loadProjects(
  preview: PreviewState | undefined,
  signal: AbortSignal
): Promise<Project[]> {
  if (import.meta.env.DEV && preview) return simulatePreview(preview, [], signal)
  const { projects } = await fetchJson(PROJECTS_URL, projectsResponseSchema, { signal })
  return projects
}

export function projectsQuery(preview: PreviewState | undefined) {
  return queryOptions({
    queryKey: ['projects', preview ?? 'live'],
    queryFn: ({ signal }) => loadProjects(preview, signal)
  })
}

export function filterProjects(projects: readonly Project[], query: string): Project[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return [...projects]
  return projects.filter((project) =>
    [project.name, project.client, project.owner].some((text) =>
      text.toLocaleLowerCase().includes(needle)
    )
  )
}

export function summarizeProjects(projects: readonly Project[]) {
  const count = (statuses: readonly ProjectStatus[]) =>
    projects.filter((project) => statuses.includes(project.status)).length
  return {
    active: count(['on_track', 'at_risk', 'blocked']),
    onTrack: count(['on_track']),
    behind: count(['at_risk', 'blocked'])
  }
}

const DUE_DATE_FORMAT = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
})

export function formatDueDate(dueDate: Date): string {
  return DUE_DATE_FORMAT.format(dueDate)
}
