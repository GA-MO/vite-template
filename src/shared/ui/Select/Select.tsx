import { Select as BaseSelect } from '@base-ui/react/select'
import { cx } from '../../lib/cx'
import { CONTROL_CLASS } from '../Field/controlClass'
import { FieldFrame } from '../Field/Field'

export interface SelectOption<Value extends string> {
  value: Value
  label: string
  disabled?: boolean | undefined
}

export interface SelectProps<Value extends string> {
  label: string
  options: ReadonlyArray<SelectOption<Value>>
  value: Value | null
  onValueChange: (value: Value | null) => void
  placeholder?: string | undefined
  hideLabel?: boolean | undefined
  hint?: string | undefined
  error?: string | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  name?: string | undefined
}

export function Select<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  placeholder = 'Choose one',
  hideLabel,
  hint,
  error,
  required,
  disabled,
  name
}: SelectProps<Value>) {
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
        <BaseSelect.Root
          items={options}
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          required={required}
          name={name}
        >
          <BaseSelect.Trigger
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            className={cx(
              CONTROL_CLASS,
              'flex cursor-pointer items-center justify-between gap-2 px-3 text-left select-none'
            )}
          >
            <BaseSelect.Value
              placeholder={placeholder}
              className='truncate data-placeholder:text-fg-subtle'
            />
            <BaseSelect.Icon className='shrink-0 text-fg-subtle'>
              <ChevronsIcon />
            </BaseSelect.Icon>
          </BaseSelect.Trigger>
          <BaseSelect.Portal>
            <BaseSelect.Positioner
              sideOffset={6}
              alignItemWithTrigger={false}
              className='z-50 outline-none'
            >
              <BaseSelect.Popup
                className={cx(
                  'min-w-anchor origin-popup rounded-control bg-surface p-1 shadow-popover ring-1 ring-border outline-none',
                  'transition duration-150 ease-out-quart data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0'
                )}
              >
                <BaseSelect.List className='max-h-available overflow-y-auto'>
                  {options.map((option) => (
                    <BaseSelect.Item
                      key={option.value}
                      value={option.value}
                      disabled={option.disabled}
                      className={cx(
                        'flex cursor-pointer items-center gap-2 rounded-control py-2 pr-3 pl-2 text-sm text-fg outline-none select-none',
                        'data-highlighted:bg-surface-muted data-selected:font-medium',
                        'data-disabled:cursor-not-allowed data-disabled:text-fg-subtle'
                      )}
                    >
                      <span className='flex size-4 shrink-0 items-center justify-center text-accent'>
                        <BaseSelect.ItemIndicator>
                          <CheckIcon />
                        </BaseSelect.ItemIndicator>
                      </span>
                      <BaseSelect.ItemText className='min-w-0 break-words'>
                        {option.label}
                      </BaseSelect.ItemText>
                    </BaseSelect.Item>
                  ))}
                </BaseSelect.List>
              </BaseSelect.Popup>
            </BaseSelect.Positioner>
          </BaseSelect.Portal>
        </BaseSelect.Root>
      )}
    </FieldFrame>
  )
}

function ChevronsIcon() {
  return (
    <svg aria-hidden viewBox='0 0 16 16' className='size-4' fill='currentColor'>
      <path d='M11 10H5l3 3.5zm0-4H5l3-3.5z' />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      aria-hidden
      viewBox='0 0 16 16'
      className='size-4'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.75'
    >
      <path d='m3 8.5 3.5 3.5 6.5-8' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  )
}
