import { createFileRoute, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useTransition, type ReactNode } from 'react'
import { Button } from '../components/Button/Button'
import { Card, type CardState } from '../components/Card/Card'
import { Field } from '../components/Field/Field'
import { cx } from '../lib/cx'
import { describeRequestError } from '../lib/fetchJson'
import {
  filterProjects,
  formatDueDate,
  loadProjects,
  PROJECT_STATUS,
  projectsSearchSchema,
  summarizeProjects,
  type Project
} from './-projects/projects'

export const Route = createFileRoute('/')({
  validateSearch: projectsSearchSchema,
  loaderDeps: ({ search }) => ({ state: search.state }),
  loader: ({ deps, abortController }) => loadProjects(deps.state, abortController.signal),
  pendingComponent: ProjectsPending,
  errorComponent: ProjectsError,
  component: ProjectsPage
})

function ProjectsPage() {
  const projects = Route.useLoaderData()
  const { q = '' } = Route.useSearch()
  const navigate = Route.useNavigate()
  const visible = filterProjects(projects, q)
  const summary = summarizeProjects(projects)

  const setQuery = (value: string) => {
    void navigate({ search: (prev) => ({ ...prev, q: value || undefined }), replace: true })
  }

  return (
    <ProjectsLayout
      search={
        <Field
          label='Search projects'
          hideLabel
          type='search'
          placeholder='Search by project, client or owner'
          value={q}
          onChange={(event) => setQuery(event.target.value)}
        />
      }
    >
      <Stats>
        <Stat title='Active' value={summary.active} />
        <Stat title='On track' value={summary.onTrack} />
        <Stat title='Needs attention' value={summary.needsAttention} />
      </Stats>
      <Card
        title='All projects'
        description={`${visible.length} of ${projects.length}`}
        state={listState(projects.length, visible.length, q, () => setQuery(''))}
      >
        <ProjectList projects={visible} />
      </Card>
    </ProjectsLayout>
  )
}

function listState(
  total: number,
  visible: number,
  query: string,
  clearQuery: () => void
): CardState | undefined {
  if (total === 0)
    return {
      kind: 'empty',
      title: 'No projects yet',
      description: 'Projects your team creates show up here.'
    }
  if (visible === 0)
    return {
      kind: 'empty',
      title: `No projects match “${query.trim()}”`,
      description: 'Try a client or owner name instead.',
      action: (
        <Button variant='secondary' size='sm' onClick={clearQuery}>
          Clear search
        </Button>
      )
    }
  return undefined
}

function ProjectsPending() {
  return (
    <ProjectsLayout
      search={
        <Field label='Search projects' hideLabel type='search' placeholder='Search' disabled />
      }
    >
      <Stats>
        <Card title='Active' state={{ kind: 'loading', lines: 1 }} />
        <Card title='On track' state={{ kind: 'loading', lines: 1 }} />
        <Card title='Needs attention' state={{ kind: 'loading', lines: 1 }} />
      </Stats>
      <Card title='All projects' state={{ kind: 'loading', lines: 5 }} />
    </ProjectsLayout>
  )
}

function ProjectsError({ error }: ErrorComponentProps) {
  const router = useRouter()
  const [retrying, startRetry] = useTransition()

  return (
    <ProjectsLayout>
      <Card
        title='All projects'
        state={{
          kind: 'error',
          title: 'Could not load projects',
          description: describeRequestError(error),
          retrying,
          onRetry: () =>
            startRetry(async () => {
              await router.invalidate()
            })
        }}
      />
    </ProjectsLayout>
  )
}

interface ProjectsLayoutProps {
  search?: ReactNode
  children: ReactNode
}

function ProjectsLayout({ search, children }: ProjectsLayoutProps) {
  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
        <div>
          <h1 className='text-2xl font-semibold tracking-tight text-fg'>Projects</h1>
          <p className='mt-1 text-sm text-fg-muted'>Delivery status across every client.</p>
        </div>
        {search && <div className='w-full sm:w-72'>{search}</div>}
      </div>
      {children}
    </div>
  )
}

function Stats({ children }: { children: ReactNode }) {
  return <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>{children}</div>
}

function Stat({ title, value }: { title: string; value: number }) {
  return (
    <Card title={title}>
      <p className='text-3xl font-semibold tracking-tight text-fg tabular-nums'>{value}</p>
    </Card>
  )
}

function ProjectList({ projects }: { projects: readonly Project[] }) {
  return (
    <ul className='-mx-5 divide-y divide-border border-t border-border'>
      {projects.map((project) => (
        <li
          key={project.id}
          className='flex flex-col gap-3 px-5 py-4 sm:grid sm:grid-cols-12 sm:items-center sm:gap-4'
        >
          <div className='min-w-0 sm:col-span-5'>
            <p className='truncate text-sm font-medium text-fg' title={project.name}>
              {project.name}
            </p>
            <p className='truncate text-sm text-fg-muted'>
              {project.client} · {project.owner}
            </p>
          </div>
          <div className='sm:col-span-3'>
            <Progress value={project.progress} />
          </div>
          <p className='text-sm text-fg-muted tabular-nums sm:col-span-2'>
            Due {formatDueDate(project.dueDate)}
          </p>
          <div className='sm:col-span-2 sm:justify-self-end'>
            <StatusBadge status={project.status} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Progress({ value }: { value: number }) {
  const rounded = Math.round(value)
  return (
    <div className='flex items-center gap-3'>
      <div aria-hidden className='h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted'>
        <div className='h-full rounded-full bg-accent' style={{ width: `${rounded}%` }} />
      </div>
      <span className='w-12 text-right text-sm text-fg-muted tabular-nums'>
        {rounded}% <span className='sr-only'>complete</span>
      </span>
    </div>
  )
}

function StatusBadge({ status }: { status: Project['status'] }) {
  const { label, tone } = PROJECT_STATUS[status]
  return (
    <span
      className={cx(
        'inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone
      )}
    >
      {label}
    </span>
  )
}
