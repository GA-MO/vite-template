import { Field as BaseField } from '@base-ui/react/field'
import { useId, type ComponentPropsWithRef, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { CONTROL_CLASS } from './controlClass'

export interface FieldIds {
  labelId: string
  describedBy: string | undefined
}

export interface FieldFrameProps {
  label: string
  hideLabel?: boolean | undefined
  hint?: string | undefined
  error?: string | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  children: (ids: FieldIds) => ReactNode
}

export function FieldFrame({
  label,
  hideLabel = false,
  hint,
  error,
  required = false,
  disabled = false,
  children
}: FieldFrameProps) {
  const id = useId()
  const labelId = `${id}-label`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined

  return (
    <BaseField.Root
      invalid={Boolean(error)}
      disabled={disabled}
      className='flex min-w-0 flex-col gap-1.5'
    >
      <BaseField.Label
        id={labelId}
        nativeLabel={false}
        render={<div />}
        className={cx(
          'text-sm font-medium break-words',
          disabled ? 'text-fg-subtle' : 'text-fg',
          hideLabel && 'sr-only'
        )}
      >
        {label}
        {required && (
          <span aria-hidden className='ml-0.5 text-danger'>
            *
          </span>
        )}
      </BaseField.Label>
      {children({ labelId, describedBy })}
      {error && (
        <BaseField.Error id={errorId} match className='text-sm break-words text-danger'>
          {error}
        </BaseField.Error>
      )}
      {hint && (
        <BaseField.Description id={hintId} className='text-sm break-words text-fg-muted'>
          {hint}
        </BaseField.Description>
      )}
    </BaseField.Root>
  )
}

export interface FieldProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'className' | 'id' | 'aria-invalid' | 'aria-describedby' | 'aria-labelledby'
> {
  label: string
  hideLabel?: boolean
  hint?: string | undefined
  error?: string | undefined
  icon?: ReactNode
}

export function Field({
  label,
  hideLabel = false,
  hint,
  error,
  icon,
  required = false,
  disabled = false,
  type = 'text',
  ...inputProps
}: FieldProps) {
  return (
    <FieldFrame
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      error={error}
      required={required}
      disabled={disabled}
    >
      {({ labelId, describedBy }) => (
        <div className='relative'>
          {icon && (
            <span className='pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-subtle'>
              {icon}
            </span>
          )}
          <BaseField.Control
            {...inputProps}
            type={type}
            required={required}
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            className={cx(CONTROL_CLASS, icon ? 'pl-9' : 'pl-3', 'pr-3 placeholder:text-fg-subtle')}
          />
        </div>
      )}
    </FieldFrame>
  )
}
