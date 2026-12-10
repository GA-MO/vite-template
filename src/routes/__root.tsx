import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'
import { Card } from '../shared/ui/Card/Card'

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound
})

const NAV_LINKS = [
  { to: '/', label: 'Projects' },
  { to: '/notes', label: 'Notes' }
] as const

const NAV_LINK_CLASS =
  'rounded-control px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const NAV_ACTIVE_CLASS = 'bg-surface-muted text-fg'
const NAV_INACTIVE_CLASS = 'text-fg-muted hover:bg-surface-muted hover:text-fg'

function RootLayout() {
  return (
    <div className='min-h-dvh'>
      <header className='border-b border-border bg-surface'>
        <div className='mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6'>
          <Link to='/' className='text-sm font-semibold text-fg'>
            Workspace
          </Link>
          <nav aria-label='Main' className='flex items-center gap-1'>
            {NAV_LINKS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true, includeSearch: false }}
                className={NAV_LINK_CLASS}
                activeProps={{ className: NAV_ACTIVE_CLASS }}
                inactiveProps={{ className: NAV_INACTIVE_CLASS }}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className='mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10'>
        <Outlet />
      </main>
    </div>
  )
}

function NotFound() {
  return (
    <Card
      title='Page not found'
      state={{
        kind: 'empty',
        title: 'This page does not exist',
        description: 'The link may be old or mistyped.',
        action: (
          <Link
            to='/'
            className='text-sm font-medium text-accent hover:text-accent-hover hover:underline'
          >
            Go to projects
          </Link>
        )
      }}
    />
  )
}
