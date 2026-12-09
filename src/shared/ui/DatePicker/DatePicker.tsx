import { Popover } from '@base-ui/react/popover'
import { DayPicker } from '@daypicker/buddhist'
import { useState } from 'react'
import { formatBuddhistDate } from '../../lib/buddhistDate'
import { cx } from '../../lib/cx'
import { CONTROL_CLASS } from '../Field/controlClass'
import { FieldFrame } from '../Field/Field'

const DAY_PICKER_CLASSES = {
  root: 'relative text-sm text-fg',
  months: 'flex flex-col',
  month: 'flex flex-col gap-3',
  month_caption: 'flex h-8 items-center px-1 font-semibold',
  caption_label: 'text-sm',
  nav: 'absolute top-0 right-0 flex gap-1',
  button_previous:
    'flex size-8 cursor-pointer items-center justify-center rounded-control text-fg-muted hover:bg-surface-muted hover:text-fg disabled:cursor-not-allowed disabled:opacity-40',
  button_next:
    'flex size-8 cursor-pointer items-center justify-center rounded-control text-fg-muted hover:bg-surface-muted hover:text-fg disabled:cursor-not-allowed disabled:opacity-40',
  chevron: 'size-4 fill-current',
  month_grid: 'border-collapse',
  weekdays: 'flex',
  weekday: 'flex size-9 items-center justify-center text-xs font-medium text-fg-subtle',
  week: 'flex',
  day: 'group size-9 p-0 text-center',
  day_button: cx(
    'flex size-9 cursor-pointer items-center justify-center rounded-control transition duration-150 ease-out-quart hover:bg-surface-muted',
    'focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed',
    'group-data-disabled:text-fg-subtle group-data-disabled:opacity-50 group-data-outside:text-fg-subtle group-data-today:font-semibold group-data-today:group-not-data-selected:text-accent',
    'group-data-selected:bg-accent group-data-selected:text-accent-fg group-data-selected:hover:bg-accent-hover'
  ),
  hidden: 'invisible'
}

export interface DatePickerProps {
  label: string
  value: Date | undefined
  onValueChange: (value: Date | undefined) => void
  placeholder?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  fromDate?: Date | undefined
  toDate?: Date | undefined
}

export function DatePicker({
  label,
  value,
  onValueChange,
  placeholder = 'Pick a date',
  hint,
  error,
  required,
  disabled,
  fromDate,
  toDate
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <FieldFrame label={label} hint={hint} error={error} required={required} disabled={disabled}>
      {({ labelId, describedBy }) => (
        <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
          <Popover.Trigger
            disabled={disabled}
            aria-labelledby={`${labelId} ${labelId}-value`}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            data-invalid={error ? '' : undefined}
            data-disabled={disabled ? '' : undefined}
            className={cx(
              CONTROL_CLASS,
              'flex cursor-pointer items-center justify-between gap-2 px-3 text-left select-none'
            )}
          >
            <span id={`${labelId}-value`} className={cx('truncate', !value && 'text-fg-subtle')}>
              {value ? formatBuddhistDate(value) : placeholder}
            </span>
            <CalendarIcon />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner sideOffset={6} align='start' className='z-50'>
              <Popover.Popup
                aria-labelledby={labelId}
                className={cx(
                  'origin-popup rounded-card bg-surface p-3 shadow-popover ring-1 ring-border outline-none',
                  'transition duration-150 ease-out-quart data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0'
                )}
              >
                <DayPicker
                  mode='single'
                  numerals='latn'
                  selected={value}
                  {...(value ? { defaultMonth: value } : {})}
                  {...(fromDate ? { startMonth: fromDate } : {})}
                  {...(toDate ? { endMonth: toDate } : {})}
                  onSelect={(date) => {
                    onValueChange(date)
                    setIsOpen(false)
                  }}
                  disabled={[
                    ...(fromDate ? [{ before: fromDate }] : []),
                    ...(toDate ? [{ after: toDate }] : [])
                  ]}
                  classNames={DAY_PICKER_CLASSES}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
    </FieldFrame>
  )
}

function CalendarIcon() {
  return (
    <svg
      aria-hidden
      viewBox='0 0 16 16'
      className='size-4 shrink-0 text-fg-subtle'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.5'
    >
      <rect x='2.5' y='3.5' width='11' height='10' rx='1.5' />
      <path d='M2.5 6.5h11M5.5 2v3M10.5 2v3' strokeLinecap='round' />
    </svg>
  )
}
