import { useQueryErrorResetBoundary, useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { createFileRoute, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import { Button } from '../shared/ui/Button/Button'
import { Card, type CardState } from '../shared/ui/Card/Card'
import { cx } from '../shared/lib/cx'
import { describeRequestError, isAccessDenied } from '../shared/lib/fetchJson'
import { formatShortDate } from '../shared/lib/formatShortDate'
import { notesQuery, notesSearchSchema, type Note } from './-notes/notes'

export const Route = createFileRoute('/notes')({
  validateSearch: notesSearchSchema,
  loaderDeps: ({ search }) => ({ state: search.state }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureInfiniteQueryData(notesQuery(deps.state)),
  pendingComponent: NotesPending,
  errorComponent: NotesError,
  component: NotesPage
})

function NotesPage() {
  const { state } = Route.useSearch()
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    useSuspenseInfiniteQuery(notesQuery(state))
  const notes = data.pages.flatMap((page) => page.items)

  return (
    <NotesLayout>
      <Card
        title='All notes'
        description={notes.length > 0 ? countLabel(notes.length, hasNextPage) : undefined}
        state={
          notes.length === 0
            ? {
                kind: 'empty',
                title: 'No notes yet',
                description: 'Notes created through the API show up here, newest first.'
              }
            : undefined
        }
        footer={
          hasNextPage ? (
            <div className='flex flex-wrap items-center justify-end gap-3'>
              {isFetchNextPageError && !isFetchingNextPage && (
                <span role='alert' className='mr-auto text-danger'>
                  Could not load older notes.
                </span>
              )}
              <Button
                variant='secondary'
                size='sm'
                loading={isFetchingNextPage}
                onClick={() => {
                  void fetchNextPage()
                }}
              >
                {nextPageLabel(isFetchingNextPage, isFetchNextPageError)}
              </Button>
            </div>
          ) : undefined
        }
      >
        <NoteList notes={notes} />
      </Card>
    </NotesLayout>
  )
}

function nextPageLabel(isFetching: boolean, hasFailed: boolean): string {
  if (hasFailed) return isFetching ? 'Retrying' : 'Try again'
  return isFetching ? 'Loading' : 'Load older notes'
}

function countLabel(count: number, hasMore: boolean): string {
  const noun = count === 1 ? 'note' : 'notes'
  return hasMore ? `Newest ${count} ${noun}` : `${count} ${noun}`
}

const SKELETON_ROWS = 5

function NotesPending() {
  return (
    <NotesLayout>
      <Card
        title='All notes'
        description='Loading notes'
        state={{ kind: 'loading', skeleton: <NoteListSkeleton /> }}
      />
    </NotesLayout>
  )
}

function NotesError({ error }: ErrorComponentProps) {
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()
  useEffect(() => {
    queryErrorResetBoundary.reset()
  }, [queryErrorResetBoundary])
  const state: CardState = isAccessDenied(error)
    ? {
        kind: 'empty',
        title: 'You do not have access to notes',
        description: 'Ask an admin for an API token with access to notes.'
      }
    : {
        kind: 'error',
        title: 'Could not load notes',
        description: describeRequestError(error),
        onRetry: () => {
          void router.invalidate()
        }
      }

  return (
    <NotesLayout>
      <Card title='All notes' state={state} />
    </NotesLayout>
  )
}

function NotesLayout({ children }: { children: ReactNode }) {
  return (
    <div className='flex flex-col gap-6'>
      <div>
        <h1 className='text-2xl font-semibold tracking-tight text-fg'>Notes</h1>
        <p className='mt-1 text-sm text-fg-muted'>Everything your team wrote down, newest first.</p>
      </div>
      {children}
    </div>
  )
}

const ROW_CLASS = 'flex items-start gap-4 px-5 py-4 sm:gap-6'

function NoteList({ notes }: { notes: readonly Note[] }) {
  return (
    <ul className='-mx-5 -mb-5 divide-y divide-border border-t border-border'>
      {notes.map((note) => (
        <li key={note.id} className={ROW_CLASS}>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-sm font-medium text-fg' title={note.title}>
              {note.title || 'Untitled'}
            </p>
            {note.body && (
              <p className='mt-0.5 line-clamp-2 text-sm/6 break-words text-fg-muted'>{note.body}</p>
            )}
          </div>
          <p className='shrink-0 text-right text-sm whitespace-nowrap text-fg-muted tabular-nums'>
            <time dateTime={note.createdAt.toISOString()}>{formatShortDate(note.createdAt)}</time>
          </p>
        </li>
      ))}
    </ul>
  )
}

function NoteListSkeleton() {
  return (
    <ul className='-mx-5 -mb-5 divide-y divide-border border-t border-border'>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <li key={index} className={ROW_CLASS}>
          <div className='flex-1'>
            <Bone height='h-5' bone='h-3 w-1/3' />
            <Bone height='mt-0.5 h-5' bone='h-3 w-3/4' />
          </div>
          <Bone height='h-5 justify-end' bone='h-3 w-20 sm:w-24' />
        </li>
      ))}
    </ul>
  )
}

function Bone({ height, bone }: { height: string; bone: string }) {
  return (
    <div className={cx('flex items-center', height)}>
      <div className={cx('rounded-full bg-surface-muted motion-safe:animate-pulse', bone)} />
    </div>
  )
}
