import preview from '#storybook/preview'
import { expect, fn, within } from 'storybook/test'
import { DataTable, type DataTableColumn } from './DataTable'

interface Invoice {
  id: string
  client: string
  amount: number
  issued: Date
}

const INVOICES: Invoice[] = [
  { id: 'INV-1042', client: 'Northwind Holdings', amount: 48_200, issued: new Date(2026, 10, 3) },
  { id: 'INV-1043', client: 'Bluewater Logistics', amount: 12_950, issued: new Date(2026, 10, 18) },
  {
    id: 'INV-1044',
    client: 'Meridian Freight & Warehousing Cooperative of the Northern Districts',
    amount: 203_400,
    issued: new Date(2026, 9, 27)
  },
  { id: 'INV-1045', client: 'Lumen Health', amount: 7_300, issued: new Date(2026, 11, 1) }
]

const MONEY = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const DAY = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

const COLUMNS: Array<DataTableColumn<Invoice>> = [
  { id: 'id', header: 'Invoice', cell: (row) => row.id, sortValue: (row) => row.id },
  { id: 'client', header: 'Client', cell: (row) => row.client, sortValue: (row) => row.client },
  {
    id: 'issued',
    header: 'Issued',
    cell: (row) => DAY.format(row.issued),
    sortValue: (row) => row.issued.getTime()
  },
  {
    id: 'amount',
    header: 'Amount',
    cell: (row) => <span className='tabular-nums'>{MONEY.format(row.amount)}</span>,
    sortValue: (row) => row.amount,
    align: 'end'
  }
]

const onRetry = fn()

const meta = preview.meta({
  component: DataTable<Invoice>,
  parameters: { layout: 'padded' },
  args: {
    caption: 'Invoices',
    columns: COLUMNS,
    rows: INVOICES,
    getRowId: (row: Invoice) => row.id
  }
})

function firstColumnValues(table: HTMLElement): string[] {
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '')
}

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const table = canvas.getByRole('table', { name: 'Invoices' })
    const amount = canvas.getByRole('columnheader', { name: /Amount/ })
    await userEvent.click(within(amount).getByRole('button'))
    await expect(amount).toHaveAttribute('aria-sort', 'ascending')
    await expect(firstColumnValues(table)).toEqual(['INV-1045', 'INV-1043', 'INV-1042', 'INV-1044'])
    await userEvent.click(within(amount).getByRole('button'))
    await expect(amount).toHaveAttribute('aria-sort', 'descending')
    await expect(firstColumnValues(table)[0]).toBe('INV-1044')
  }
})

export const SortedByDate = meta.story({ args: { initialSort: { id: 'issued', desc: true } } })

export const Loading = meta.story({
  args: { state: { kind: 'loading', rows: 4 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: 'Invoices' })).toHaveAttribute(
      'aria-busy',
      'true'
    )
  }
})

export const Empty = meta.story({
  args: {
    rows: [],
    state: {
      kind: 'empty',
      title: 'No invoices yet',
      description: 'Invoices appear here once a project bills its first milestone.'
    }
  }
})

export const Failed = meta.story({
  args: {
    state: {
      kind: 'error',
      title: 'Could not load invoices',
      description: 'We could not reach the server. Check your connection and try again.',
      onRetry
    }
  },
  play: async ({ canvas, userEvent }) => {
    onRetry.mockClear()
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
    await expect(onRetry).toHaveBeenCalledOnce()
  }
})
