import { infiniteQueryOptions } from '@tanstack/react-query'
import * as z from 'zod/mini'
import { endpoint } from '../../shared/api/endpoint'
import { previewStateSchema, simulatePreview, type PreviewState } from '../../shared/lib/preview'

const isoDateTime = z.pipe(
  z.iso.datetime({ offset: true }),
  z.transform((value) => new Date(value))
)

const noteSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime
})

export const notePageSchema = z.object({
  items: z.array(noteSchema).check(
    z.refine((notes) => new Set(notes.map((note) => note.id)).size === notes.length, {
      message: 'Note ids must be unique'
    })
  ),
  nextCursor: z.optional(z.string().check(z.minLength(1)))
})

export type Note = z.output<typeof noteSchema>
export type NotePage = z.output<typeof notePageSchema>

export const listNotes = endpoint({ method: 'get', path: '/notes', response: notePageSchema })

export const NOTES_PER_PAGE = 20

const EMPTY_PAGE: NotePage = { items: [] }

export const notesSearchSchema = z.object({
  state: z.catch(z.optional(previewStateSchema), undefined)
})

export function loadNotePage(
  preview: PreviewState | undefined,
  cursor: string | undefined,
  signal: AbortSignal
): Promise<NotePage> {
  if (import.meta.env.DEV && preview) return simulatePreview(preview, EMPTY_PAGE, signal)
  return listNotes({ query: { cursor, limit: NOTES_PER_PAGE }, signal })
}

export function notesQuery(preview: PreviewState | undefined) {
  return infiniteQueryOptions({
    queryKey: ['notes', preview ?? 'live'],
    queryFn: ({ pageParam, signal }) => loadNotePage(preview, pageParam || undefined, signal),
    initialPageParam: '',
    getNextPageParam: (page: NotePage) => page.nextCursor
  })
}

const UPDATED_FORMAT = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
})

export function formatUpdated(date: Date): string {
  return UPDATED_FORMAT.format(date)
}
