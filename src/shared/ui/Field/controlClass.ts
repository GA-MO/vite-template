import { cx } from '../../lib/cx'

export const CONTROL_CLASS = cx(
  'h-10 w-full min-w-0 rounded-control bg-surface text-sm text-fg shadow-control ring-1 ring-border-strong ring-inset',
  'transition duration-150 ease-out-quart focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
  'hover:not-data-disabled:ring-fg-subtle data-popup-open:ring-2 data-popup-open:ring-accent',
  'data-invalid:ring-danger data-invalid:focus-visible:ring-danger',
  'data-disabled:cursor-not-allowed data-disabled:bg-surface-muted data-disabled:text-fg-muted data-disabled:shadow-none'
)
