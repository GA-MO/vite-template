import { z } from 'zod'
import { fetchJson } from '../../lib/fetchJson'
import { previewStateSchema, simulatePreview, type PreviewState } from '../../lib/preview'

export const PROJECT_STATUS = {
  on_track: { label: 'On track', tone: 'bg-success-soft text-success' },
  at_risk: { label: 'At risk', tone: 'bg-warning-soft text-warning' },
  blocked: { label: 'Blocked', tone: 'bg-danger-soft text-danger' },
  done: { label: 'Done', tone: 'bg-surface-muted text-fg-muted' }
} as const

const projectStatusSchema = z.enum(['on_track', 'at_risk', 'blocked', 'done'])

const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  client: z.string().trim().min(1),
  owner: z.string().trim().min(1),
  status: projectStatusSchema,
  progress: z.number().min(0).max(100),
  dueDate: z.iso.date()
})

export const projectsResponseSchema = z.object({
  projects: z
    .array(projectSchema)
    .refine((projects) => new Set(projects.map((project) => project.id)).size === projects.length, {
      message: 'Project ids must be unique'
    })
})

export type Project = z.infer<typeof projectSchema>
export type ProjectStatus = z.infer<typeof projectStatusSchema>

export const projectsSearchSchema = z.object({
  q: z
    .union([z.string(), z.number().transform(String)])
    .optional()
    .catch(undefined),
  state: previewStateSchema.optional().catch(undefined)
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
    needsAttention: count(['at_risk', 'blocked'])
  }
}

const DUE_DATE_FORMAT = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
})

export function formatDueDate(isoDate: string): string {
  const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number)
  return DUE_DATE_FORMAT.format(new Date(year, month - 1, day))
}
