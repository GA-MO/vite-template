import preview from '#storybook/preview'
import { expect, fn, screen, waitFor, within } from 'storybook/test'
import { formatBuddhistDate } from '../../lib/buddhistDate'
import { lowContrastText } from '../Theme/textContrast'
import { DatePicker } from './DatePicker'

const onValueChange = fn()
const DUE = new Date(2026, 11, 10)

const meta = preview.meta({
  component: DatePicker,
  args: {
    label: 'Due date',
    value: undefined,
    onValueChange
  }
})

export const Empty = meta.story({
  args: { fromDate: new Date(2026, 11, 1), toDate: new Date(2027, 2, 31) },
  play: async ({ canvas, userEvent }) => {
    onValueChange.mockClear()
    const trigger = canvas.getByRole('button', { name: /Due date/ })
    await expect(trigger).toHaveTextContent('Pick a date')
    await userEvent.click(trigger)
    const grid = await screen.findByRole('grid')
    await expect(grid).toHaveAccessibleName(/2569/)
    await userEvent.click(screen.getByRole('button', { name: /15/ }))
    await expect(onValueChange).toHaveBeenCalledWith(new Date(2026, 11, 15))
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument())
  }
})

export const Selected = meta.story({
  args: { value: DUE },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /Due date/ })).toHaveTextContent(
      formatBuddhistDate(DUE)
    )
    await expect(formatBuddhistDate(DUE)).toContain('2569')
  }
})

export const SelectedToday = meta.story({
  args: { value: new Date() },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Due date/ }))
    const grid = await screen.findByRole('grid')
    const selectedDay = within(grid).getByRole('gridcell', { selected: true })
    await expect(lowContrastText(selectedDay.querySelectorAll('button'))).toEqual([])
  }
})

export const WithHint = meta.story({
  args: { hint: 'Shown in Buddhist Era, the way Thai documents print it.' }
})

export const Invalid = meta.story({
  args: { error: 'Pick a date after the kickoff.', value: DUE },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: /Due date/ })
    await expect(trigger).toBeInvalid()
    await expect(trigger).toHaveAccessibleDescription('Pick a date after the kickoff.')
  }
})

export const Disabled = meta.story({
  args: { value: DUE, disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /Due date/ })).toBeDisabled()
  }
})

export const LongText = meta.story({
  args: {
    label: 'Handover date for the regional infrastructure modernisation programme',
    hint: 'The northern district team needs two weeks of notice before the handover.'
  }
})
