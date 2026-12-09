import preview from '#storybook/preview'
import { expect, fn, screen, waitFor } from 'storybook/test'
import { Select } from './Select'

const STATUS_OPTIONS = [
  { value: 'on-track', label: 'On track' },
  { value: 'at-risk', label: 'At risk' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'done', label: 'Done', disabled: true }
]

const onValueChange = fn()

const meta = preview.meta({
  component: Select,
  args: {
    label: 'Status',
    options: STATUS_OPTIONS,
    value: null,
    onValueChange,
    placeholder: 'Choose a status'
  }
})

export const Empty = meta.story({
  play: async ({ canvas, userEvent }) => {
    onValueChange.mockClear()
    const trigger = canvas.getByRole('combobox', { name: /Status/ })
    await expect(trigger).toHaveTextContent('Choose a status')
    await userEvent.click(trigger)
    await userEvent.click(await screen.findByRole('option', { name: 'At risk' }))
    await expect(onValueChange).toHaveBeenCalledWith('at-risk', expect.anything())
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
  }
})

export const Selected = meta.story({
  args: { value: 'blocked' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: /Status/ })).toHaveTextContent('Blocked')
  }
})

export const WithHint = meta.story({
  args: { hint: 'Everyone on the project sees this.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: /Status/ })).toHaveAccessibleDescription(
      'Everyone on the project sees this.'
    )
  }
})

export const Required = meta.story({ args: { required: true } })

export const Invalid = meta.story({
  args: { error: 'Pick a status before saving.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: /Status/ })).toHaveAccessibleDescription(
      'Pick a status before saving.'
    )
  }
})

export const Disabled = meta.story({
  args: { value: 'on-track', disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: /Status/ })).toBeDisabled()
  }
})

export const LongText = meta.story({
  args: {
    label: 'Responsible team for the regional infrastructure modernisation programme',
    options: [
      {
        value: 'ops',
        label: 'Northern district operations, logistics and warehousing coordination group'
      },
      { value: 'finance', label: 'Finance' }
    ],
    value: 'ops'
  }
})
