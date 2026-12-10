import { useQueryErrorResetBoundary, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import { Button } from '../shared/ui/Button/Button'
import { Card, type CardState } from '../shared/ui/Card/Card'
import { Field, type FieldProps } from '../shared/ui/Field/Field'
import { cx } from '../shared/lib/cx'
import { describeRequestError, isAccessDenied } from '../shared/lib/fetchJson'
import { formatShortDate } from '../shared/lib/formatShortDate'
import {
  filterProjects,
  projectsQuery,
  PROJECT_STATUS,
  projectsSearchSchema,
  summarizeProjects,
  type Project
} from './-projects/projects'

export const Route = createFileRoute('/')({
  validateSearch: projectsSearchSchema,
  loaderDeps: ({ search }) => ({ state: search.state }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(projectsQuery(deps.state)),
  pendingComponent: ProjectsPending,
  errorComponent: ProjectsError,
  component: ProjectsPage
})

function ProjectsPage() {
  const { q = '', state } = Route.useSearch()
  const { data: projects } = useSuspenseQuery(projectsQuery(state))
  const navigate = Route.useNavigate()
  const visible = filterProjects(projects, q)
  const summary = summarizeProjects(projects)

  const setQuery = (value: string) => {
    void navigate({ search: (prev) => ({ ...prev, q: value || undefined }), replace: true })
  }

  return (
    <ProjectsLayout
      search={<SearchField value={q} onChange={(event) => setQuery(event.target.value)} />}
    >
      <Stats>
        <Stat title='Active' value={summary.active} hint={`${projects.length} in total`} />
        <Stat title='On track' value={summary.onTrack} hint={onTrackHint(summary)} />
        <Stat title='Behind' value={summary.behind} hint='At risk or blocked' />
      </Stats>
      <Card
        title='All projects'
        description={projects.length > 0 ? `${visible.length} of ${projects.length}` : undefined}
        state={listState(projects.length, visible.length, q, () => setQuery(''))}
      >
        <ProjectList projects={visible} />
      </Card>
    </ProjectsLayout>
  )
}

function SearchIcon() {
  return (
    <svg aria-hidden viewBox='0 0 16 16' className='size-4' fill='none' stroke='currentColor'>
      <circle cx='7' cy='7' r='4.5' strokeWidth='1.5' />
      <path d='m10.5 10.5 3 3' strokeWidth='1.5' strokeLinecap='round' />
    </svg>
  )
}

function onTrackHint({ active, onTrack }: { active: number; onTrack: number }): string {
  if (active === 0) return 'Nothing active'
  return `${Math.round((onTrack / active) * 100)}% of active`
}

function SearchField(props: Omit<FieldProps, 'label' | 'hideLabel' | 'type' | 'placeholder'>) {
  return (
    <Field
      {...props}
      label='Search projects'
      hideLabel
      type='search'
      placeholder='Search by project, client or owner'
      icon={<SearchIcon />}
    />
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

const STAT_TITLES = ['Active', 'On track', 'Behind'] as const
const SKELETON_ROWS = 6

function ProjectsPending() {
  return (
    <ProjectsLayout search={<SearchField disabled />}>
      <Stats>
        {STAT_TITLES.map((title) => (
          <Card key={title} title={title} state={{ kind: 'loading', skeleton: <StatSkeleton /> }} />
        ))}
      </Stats>
      <Card
        title='All projects'
        description='Loading projects'
        state={{ kind: 'loading', skeleton: <ProjectListSkeleton /> }}
      />
    </ProjectsLayout>
  )
}

function ProjectsError({ error }: ErrorComponentProps) {
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()
  useEffect(() => {
    queryErrorResetBoundary.reset()
  }, [queryErrorResetBoundary])
  const state: CardState = isAccessDenied(error)
    ? {
        kind: 'empty',
        title: 'You do not have access to projects',
        description: 'Ask a workspace admin to add you to the projects team.'
      }
    : {
        kind: 'error',
        title: 'Could not load projects',
        description: describeRequestError(error),
        onRetry: () => {
          void router.invalidate()
        }
      }

  return (
    <ProjectsLayout search={<SearchField disabled />}>
      <Card title='All projects' state={state} />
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
  return <div className='grid grid-cols-3 gap-3 sm:gap-4'>{children}</div>
}

interface StatProps {
  title: string
  value: number
  hint: string
}

function Stat({ title, value, hint }: StatProps) {
  return (
    <Card title={title}>
      <p className='text-2xl font-semibold tracking-tight text-fg tabular-nums sm:text-3xl'>
        {value}
      </p>
      <p className='mt-1 truncate text-sm text-fg-muted max-sm:hidden'>{hint}</p>
    </Card>
  )
}

function StatSkeleton() {
  return (
    <div>
      <BoneLine height='h-8 sm:h-9' bone='h-6 w-10 sm:h-7' />
      <BoneLine height='mt-1 h-5 max-sm:hidden' bone='h-3 w-3/4' />
    </div>
  )
}

function ProjectListSkeleton() {
  return (
    <ul className='-mx-5 -mb-5 divide-y divide-border border-t border-border'>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <li key={index} className={cx(ROW_CLASS, 'py-4')}>
          <div className='md:col-span-6'>
            <BoneLine height='h-5' bone='h-3 w-1/2' />
            <BoneLine height='h-5' bone='h-3 w-2/3' />
          </div>
          <BoneLine height='h-5 md:col-span-3' bone='h-1.5 w-full' />
          <BoneLine height='h-5 md:col-span-3 md:justify-end' bone='h-3 w-28' />
        </li>
      ))}
    </ul>
  )
}

interface BoneLineProps {
  height: string
  bone: string
}

function BoneLine({ height, bone }: BoneLineProps) {
  return (
    <div className={cx('flex items-center', height)}>
      <div className={cx('rounded-full bg-surface-muted motion-safe:animate-pulse', bone)} />
    </div>
  )
}

const ROW_CLASS = 'flex flex-col gap-2.5 px-5 md:grid md:grid-cols-12 md:items-center md:gap-6'

function ProjectList({ projects }: { projects: readonly Project[] }) {
  return (
    <ul className='-mx-5 -mb-5 divide-y divide-border border-t border-border'>
      {projects.map((project) => (
        <li key={project.id} className={cx(ROW_CLASS, 'py-4')}>
          <div className='min-w-0 md:col-span-6'>
            <div className='flex min-w-0 items-center gap-2'>
              <p className='truncate text-sm font-medium text-fg' title={project.name}>
                {project.name}
              </p>
              <StatusBadge status={project.status} />
            </div>
            <p className='truncate text-sm text-fg-muted'>
              {project.client} · {project.owner}
            </p>
          </div>
          <div className='md:col-span-3'>
            <Progress value={project.progress} />
          </div>
          <p className='text-sm whitespace-nowrap text-fg-muted tabular-nums md:col-span-3 md:text-right'>
            Due {formatShortDate(project.dueDate)}
          </p>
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
        'inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone
      )}
    >
      {label}
    </span>
  )
}
