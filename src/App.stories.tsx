import preview from '#storybook/preview'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { useState } from 'react'
import { expect } from 'storybook/test'
import { createAppRouter, PENDING_MS } from './router'
import { createQueryClient } from './shared/lib/queryClient'

interface AppAtProps {
  url: string
}

function AppAt({ url }: AppAtProps) {
  const [app] = useState(() => {
    const queryClient = createQueryClient()
    const history = createMemoryHistory({ initialEntries: [url] })
    return { queryClient, router: createAppRouter(queryClient, history) }
  })
  return (
    <QueryClientProvider client={app.queryClient}>
      <RouterProvider router={app.router} />
    </QueryClientProvider>
  )
}

const meta = preview.meta({
  title: 'App',
  component: AppAt,
  parameters: { layout: 'fullscreen' }
})

export const SkeletonSoonAfterNavigation = meta.story({
  args: { url: '/?state=loading' },
  play: async ({ canvas }) => {
    const start = performance.now()
    await expect(await canvas.findByText('Loading projects', {}, { timeout: 2000 })).toBeVisible()
    await expect(performance.now() - start).toBeLessThan(PENDING_MS + 400)
  }
})
