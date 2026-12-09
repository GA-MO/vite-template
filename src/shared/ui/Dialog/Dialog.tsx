import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/cx'

const SIZE_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl'
} as const

export type DialogSize = keyof typeof SIZE_CLASS

export interface DialogProps {
  title: string
  description?: string | undefined
  trigger?: ReactElement | undefined
  open?: boolean | undefined
  onOpenChange?: ((open: boolean) => void) | undefined
  actions?: ReactNode
  size?: DialogSize | undefined
  children?: ReactNode
}

export function Dialog({
  title,
  description,
  trigger,
  open,
  onOpenChange,
  actions,
  size = 'md',
  children
}: DialogProps) {
  return (
    <BaseDialog.Root {...(open === undefined ? {} : { open })} onOpenChange={onOpenChange}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className='fixed inset-0 z-40 bg-overlay transition duration-200 ease-out-quart data-ending-style:opacity-0 data-starting-style:opacity-0' />
        <BaseDialog.Viewport className='fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center'>
          <BaseDialog.Popup
            className={cx(
              'flex max-h-full w-full flex-col overflow-hidden rounded-card bg-surface shadow-popover ring-1 ring-border outline-none',
              'transition duration-200 ease-out-quart data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0',
              SIZE_CLASS[size]
            )}
          >
            <header className='flex items-start gap-4 border-b border-border px-6 py-5'>
              <div className='min-w-0 flex-1'>
                <BaseDialog.Title className='text-lg font-semibold break-words text-fg'>
                  {title}
                </BaseDialog.Title>
                {description && (
                  <BaseDialog.Description className='mt-1 text-sm break-words text-fg-muted'>
                    {description}
                  </BaseDialog.Description>
                )}
              </div>
              <BaseDialog.Close
                aria-label='Close'
                className='-mt-1 -mr-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-fg-subtle transition duration-150 ease-out-quart hover:bg-surface-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-accent'
              >
                <CloseIcon />
              </BaseDialog.Close>
            </header>
            {children && <div className='min-h-0 overflow-y-auto px-6 py-5'>{children}</div>}
            {actions && (
              <footer className='flex flex-wrap justify-end gap-2 border-t border-border bg-surface-muted px-6 py-4'>
                {actions}
              </footer>
            )}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}

export const DialogClose = BaseDialog.Close

function CloseIcon() {
  return (
    <svg
      aria-hidden
      viewBox='0 0 16 16'
      className='size-4'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.75'
    >
      <path d='m4 4 8 8m0-8-8 8' strokeLinecap='round' />
    </svg>
  )
}
