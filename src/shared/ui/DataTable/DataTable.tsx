import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type RowData,
  type SortingState
} from '@tanstack/react-table'
import { useState, type ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { RetryButton, StateMessage } from '../Card/Card'

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric }
})

type SortValue = string | number | Date

export interface DataTableColumn<Row> {
  id: string
  header: string
  cell: (row: Row) => ReactNode
  sortValue?: ((row: Row) => SortValue) | undefined
  align?: 'start' | 'end' | undefined
}

export type DataTableState =
  | { kind: 'loading'; rows?: number | undefined }
  | { kind: 'empty'; title: string; description?: string | undefined; action?: ReactNode }
  | { kind: 'error'; title: string; description?: string | undefined; onRetry: () => void }

export interface DataTableProps<Row extends RowData> {
  caption: string
  columns: ReadonlyArray<DataTableColumn<Row>>
  rows: readonly Row[]
  getRowId: (row: Row) => string
  state?: DataTableState | undefined
  initialSort?: { id: string; desc: boolean } | undefined
}

const ALIGN_CLASS = { start: 'text-left', end: 'text-right' } as const

export function DataTable<Row extends RowData>({
  caption,
  columns,
  rows,
  getRowId,
  state,
  initialSort
}: DataTableProps<Row>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort ? [initialSort] : [])
  const helper = createColumnHelper<typeof features, Row>()
  const table = useTable({
    features,
    columns: helper.columns(
      columns.map((column) =>
        helper.accessor((row) => column.sortValue?.(row) ?? '', {
          id: column.id,
          header: column.header,
          enableSorting: column.sortValue !== undefined,
          sortFn: 'alphanumeric'
        })
      )
    ),
    data: rows,
    getRowId: (row) => getRowId(row),
    state: { sorting },
    onSortingChange: setSorting,
    sortDescFirst: false
  })

  const columnById = new Map(columns.map((column) => [column.id, column]))

  return (
    <div className='min-w-0 overflow-x-auto rounded-card bg-surface shadow-card ring-1 ring-border'>
      <table aria-busy={state?.kind === 'loading' || undefined} className='w-full text-sm'>
        <caption className='sr-only'>{caption}</caption>
        <thead className='border-b border-border bg-surface-muted'>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const column = columnById.get(header.column.id)
                const label = column?.header ?? header.column.id
                const sorted = header.column.getIsSorted()
                return (
                  <th
                    key={header.id}
                    scope='col'
                    aria-sort={
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                    }
                    className={cx(
                      'px-4 py-2.5 font-medium whitespace-nowrap text-fg-muted',
                      ALIGN_CLASS[column?.align ?? 'start']
                    )}
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type='button'
                        onClick={header.column.getToggleSortingHandler()}
                        className={cx(
                          'inline-flex cursor-pointer items-center gap-1 rounded-control transition duration-150 ease-out-quart hover:text-fg focus-visible:outline-2 focus-visible:outline-accent',
                          column?.align === 'end' && 'flex-row-reverse'
                        )}
                      >
                        <span>{label}</span>
                        <SortIcon direction={sorted} />
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody className='divide-y divide-border'>
          {state ? (
            <DataTableStateRows state={state} columnCount={columns.length} />
          ) : (
            table.getRowModel().rows.map((row) => (
              <tr key={row.id} className='transition duration-150 hover:bg-surface-muted'>
                {row.getAllCells().map((cell) => {
                  const column = columnById.get(cell.column.id)
                  return (
                    <td
                      key={cell.id}
                      className={cx(
                        'px-4 py-3 align-top text-fg',
                        ALIGN_CLASS[column?.align ?? 'start']
                      )}
                    >
                      {column?.cell(row.original)}
                    </td>
                  )
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function DataTableStateRows({
  state,
  columnCount
}: {
  state: DataTableState
  columnCount: number
}) {
  switch (state.kind) {
    case 'loading':
      return indexes(state.rows ?? 5).map((rowIndex) => (
        <tr key={rowIndex} aria-hidden={rowIndex > 0 || undefined}>
          {indexes(columnCount).map((cellIndex) => (
            <td key={cellIndex} className='px-4 py-3'>
              {rowIndex === 0 && cellIndex === 0 && <span className='sr-only'>Loading</span>}
              <div className='h-5 py-1'>
                <div className='h-3 rounded-full bg-surface-muted motion-safe:animate-pulse' />
              </div>
            </td>
          ))}
        </tr>
      ))
    case 'empty':
      return (
        <tr>
          <td colSpan={columnCount} className='p-4'>
            <StateMessage
              title={state.title}
              description={state.description}
              action={state.action}
            />
          </td>
        </tr>
      )
    case 'error':
      return (
        <tr>
          <td colSpan={columnCount} className='p-4'>
            <div role='alert'>
              <StateMessage
                title={state.title}
                description={state.description}
                action={<RetryButton onRetry={state.onRetry} retrying={false} />}
              />
            </div>
          </td>
        </tr>
      )
  }
}

function indexes(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index)
}

function SortIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
  return (
    <svg
      aria-hidden
      viewBox='0 0 16 16'
      className={cx('size-3.5', direction ? 'text-fg' : 'text-fg-subtle')}
      fill='currentColor'
    >
      {direction !== 'desc' && <path d='M11 7H5l3-3.5z' />}
      {direction !== 'asc' && <path d='M11 9H5l3 3.5z' />}
    </svg>
  )
}
