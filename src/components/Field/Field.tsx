import { useId, type ComponentPropsWithRef } from 'react'
import { cx } from '../../lib/cx'

export interface FieldProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'className' | 'id' | 'aria-invalid' | 'aria-describedby'
> {
  label: string
  hideLabel?: boolean
  hint?: string | undefined
  error?: string | undefined
}

export function Field({
  label,
  hideLabel = false,
  hint,
  error,
  required = false,
  disabled = false,
  type = 'text',
  ...inputProps
}: FieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ')

  return (
    <div className='flex min-w-0 flex-col gap-1.5'>
      <label
        htmlFor={id}
        className={cx(
          'text-sm font-medium break-words text-fg',
          hideLabel && 'sr-only',
          disabled && 'text-fg-subtle'
        )}
      >
        {label}
        {required && (
          <span aria-hidden className='ml-0.5 text-danger'>
            *
          </span>
        )}
      </label>
      <input
        {...inputProps}
        id={id}
        type={type}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cx(
          'h-10 w-full min-w-0 rounded-control bg-surface px-3 text-sm text-fg shadow-control ring-1 ring-inset placeholder:text-fg-subtle',
          'transition duration-150 ease-out-quart focus:ring-2 focus:outline-none',
          'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-muted disabled:shadow-none',
          error
            ? 'ring-danger focus:ring-danger'
            : 'ring-border-strong focus:ring-accent hover:enabled:ring-fg-subtle'
        )}
      />
      {error && (
        <p id={errorId} className='text-sm break-words text-danger'>
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className='text-sm break-words text-fg-muted'>
          {hint}
        </p>
      )}
    </div>
  )
}
