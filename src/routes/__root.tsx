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

function RootLayout() {
  return (
    <div className='min-h-dvh'>
      <header className='border-b border-border bg-surface'>
        <div className='mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-6'>
          <Link to='/' className='text-sm font-semibold text-fg'>
            Workspace
          </Link>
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
