import type { ComponentPropsWithRef, ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Spinner } from '../Spinner'

const VARIANT_CLASS = {
  primary: 'bg-accent text-accent-fg shadow-control hover:bg-accent-hover',
  secondary:
    'bg-surface text-fg shadow-control ring-1 ring-border-strong ring-inset hover:bg-surface-muted',
  ghost: 'text-fg-muted hover:bg-surface-muted hover:text-fg',
  danger: 'bg-danger text-danger-fg shadow-control hover:bg-danger-hover'
} as const

const SIZE_CLASS = {
  sm: 'h-8 gap-1.5 px-3 text-sm',
  md: 'h-10 gap-2 px-4 text-sm'
} as const

export type ButtonVariant = keyof typeof VARIANT_CLASS
export type ButtonSize = keyof typeof SIZE_CLASS

export interface ButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'className'> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  loading?: boolean
  fullWidth?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  fullWidth = false,
  disabled = false,
  type = 'button',
  children,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      {...buttonProps}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex max-w-full min-w-0 items-center justify-center rounded-control font-medium whitespace-nowrap transition duration-150 ease-out-quart select-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'enabled:active:scale-98',
        loading
          ? 'cursor-progress'
          : 'cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
        fullWidth && 'w-full',
        VARIANT_CLASS[variant],
        SIZE_CLASS[size]
      )}
    >
      {loading ? <Spinner /> : icon}
      <span className='truncate'>{children}</span>
    </button>
  )
}
