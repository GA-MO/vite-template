import { useId, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Button } from '../Button/Button'

export type CardState =
  | { kind: 'loading'; lines?: number; skeleton?: ReactNode }
  | { kind: 'empty'; title: string; description?: string | undefined; action?: ReactNode }
  | {
      kind: 'error'
      title: string
      description?: string | undefined
      onRetry: () => void
      retrying?: boolean
    }

export interface CardProps {
  title: string
  description?: string | undefined
  actions?: ReactNode
  footer?: ReactNode
  state?: CardState | undefined
  children?: ReactNode
}

const SKELETON_WIDTHS = ['w-full', 'w-11/12', 'w-4/5', 'w-2/3', 'w-3/4'] as const

export function Card({ title, description, actions, footer, state, children }: CardProps) {
  const titleId = useId()
  return (
    <article
      aria-labelledby={titleId}
      aria-busy={state?.kind === 'loading' || undefined}
      className='flex min-w-0 flex-col rounded-card bg-surface shadow-card ring-1 ring-border'
    >
      <header className='flex items-start gap-4 px-5 pt-4'>
        <div className='min-w-0 flex-1'>
          <h2 id={titleId} className='text-sm font-semibold break-words text-fg'>
            {title}
          </h2>
          {description && <p className='mt-1 text-sm break-words text-fg-muted'>{description}</p>}
        </div>
        {actions && <div className='flex shrink-0 items-center gap-2'>{actions}</div>}
      </header>
      <div className='min-w-0 flex-1 px-5 pt-3 pb-5'>
        {state ? <CardStateBody state={state} /> : children}
      </div>
      {footer && (
        <footer className='rounded-b-card border-t border-border bg-surface-muted px-5 py-3 text-sm text-fg-muted'>
          {footer}
        </footer>
      )}
    </article>
  )
}

function CardStateBody({ state }: { state: CardState }) {
  switch (state.kind) {
    case 'loading':
      return (
        <>
          <span className='sr-only'>Loading</span>
          {state.skeleton ?? <CardSkeleton lines={state.lines ?? 3} />}
        </>
      )
    case 'empty':
      return (
        <CardMessage title={state.title} description={state.description} action={state.action} />
      )
    case 'error':
      return (
        <div role='alert'>
          <CardMessage
            title={state.title}
            description={state.description}
            action={
              <Button
                variant='secondary'
                size='sm'
                loading={state.retrying ?? false}
                onClick={state.onRetry}
              >
                {state.retrying ? 'Retrying' : 'Try again'}
              </Button>
            }
          />
        </div>
      )
  }
}

function CardSkeleton({ lines }: { lines: number }) {
  return (
    <div aria-hidden className='flex flex-col gap-3 py-1'>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className={cx(
            'h-3 rounded-full bg-surface-muted motion-safe:animate-pulse',
            SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]
          )}
        />
      ))}
    </div>
  )
}

interface CardMessageProps {
  title: string
  description: string | undefined
  action: ReactNode
}

function CardMessage({ title, description, action }: CardMessageProps) {
  return (
    <div className='flex flex-col items-start gap-3 rounded-control bg-surface-muted px-4 py-4'>
      <div className='min-w-0'>
        <p className='text-sm font-medium break-words text-fg'>{title}</p>
        {description && <p className='mt-1 text-sm break-words text-fg-muted'>{description}</p>}
      </div>
      {action}
    </div>
  )
}
