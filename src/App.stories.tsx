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

const NOTES = {
  items: [
    {
      id: '6f1c2b3a-4d5e-4f60-8a71-9b2c3d4e5f60',
      title: 'Quarterly planning: decisions we still owe the finance team before the budget review',
      body: 'Confirm the hiring plan for the platform team, move the vendor renewal to March, and send the revised headcount sheet with the assumptions written out so nobody has to guess what changed since the last version.',
      createdAt: '2026-12-08T09:15:00.000Z',
      updatedAt: '2026-12-09T14:02:00.000Z'
    },
    {
      id: '0b5c3f86-6d3a-4f43-9a52-2a0e0c8a5f11',
      title: 'สรุปประชุมทีมขายประจำสัปดาห์',
      body: 'ลูกค้ารายใหม่สามราย ต้องส่งใบเสนอราคาภายในวันศุกร์',
      createdAt: '2026-12-01T03:30:00.000Z',
      updatedAt: '2026-12-02T09:00:00+07:00'
    },
    {
      id: '9d8e7f60-1a2b-4c3d-8e4f-5a6b7c8d9e0f',
      title: 'Groceries',
      body: '',
      createdAt: '2026-11-20T18:00:00.000Z',
      updatedAt: '2026-11-20T18:00:00.000Z'
    }
  ],
  nextCursor: 'AAAAAAAAAAAAAAAAAAAAAA'
}

const OLDER_NOTES = {
  items: [
    {
      id: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
      title: 'Kickoff checklist',
      body: 'Book the room, send the agenda, share the shared drive link.',
      createdAt: '2026-11-02T08:00:00.000Z',
      updatedAt: '2026-11-02T08:00:00.000Z'
    }
  ]
}

function serveNotes(pages: Record<string, unknown>) {
  const real = globalThis.fetch
  globalThis.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.origin)
    if (!url.pathname.startsWith('/backend/notes')) return real(input, init)
    return Promise.resolve(Response.json(pages[url.searchParams.get('cursor') ?? 'first']))
  }
  return () => {
    globalThis.fetch = real
  }
}

export const NotesReady = meta.story({
  args: { url: '/notes' },
  beforeEach: () => serveNotes({ first: NOTES, [NOTES.nextCursor]: OLDER_NOTES }),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText('Newest 3 notes')).toBeVisible()
    await expect(canvas.getByText('สรุปประชุมทีมขายประจำสัปดาห์')).toBeVisible()
    await expect(canvas.getByRole('link', { name: 'Notes' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Load older notes' }))
    await expect(await canvas.findByText('Kickoff checklist')).toBeVisible()
    await expect(canvas.getByText('4 notes')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'Load older notes' })).toBeNull()
  }
})

export const NotesRejectsAResponseThatBreaksTheContract = meta.story({
  args: { url: '/notes' },
  beforeEach: () =>
    serveNotes({
      first: { items: [{ ...NOTES.items[0], updatedAt: 'yesterday' }], nextCursor: 42 }
    }),
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('Could not load notes', {}, { timeout: 4000 })
    ).toBeVisible()
    await expect(
      canvas.getByText(/The server sent data this page does not understand/)
    ).toBeVisible()
  }
})

export const NotesLoading = meta.story({
  args: { url: '/notes?state=loading' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('Loading notes', {}, { timeout: 2000 })).toBeVisible()
  }
})

export const NotesEmpty = meta.story({
  args: { url: '/notes?state=empty' },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText('No notes yet', {}, { timeout: 4000 })).toBeVisible()
  }
})

export const NotesError = meta.story({
  args: { url: '/notes?state=error' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('Could not load notes', {}, { timeout: 4000 })
    ).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeEnabled()
  }
})

export const NotesDenied = meta.story({
  args: { url: '/notes?state=denied' },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('You do not have access to notes', {}, { timeout: 4000 })
    ).toBeVisible()
  }
})
