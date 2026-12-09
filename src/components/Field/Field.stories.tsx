import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { Field } from './Field'

const meta = {
  component: Field,
  args: { label: 'Project name', placeholder: 'Northwind onboarding' }
} satisfies Meta<typeof Field>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByLabelText('Project name')
    await expect(input).toHaveValue('')
    await userEvent.type(input, 'Atlas')
    await expect(input).toHaveValue('Atlas')
  }
}

export const Filled: Story = { args: { defaultValue: 'Atlas migration' } }

export const WithHint: Story = {
  args: { hint: 'Shown to everyone in the workspace.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Project name')).toHaveAccessibleDescription(
      'Shown to everyone in the workspace.'
    )
  }
}

export const Required: Story = { args: { required: true } }

export const Invalid: Story = {
  args: {
    defaultValue: 'A',
    error: 'Use at least 3 characters.',
    hint: 'Shown to everyone in the workspace.'
  },
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Project name')
    await expect(input).toBeInvalid()
    await expect(input).toHaveAccessibleDescription(
      'Use at least 3 characters. Shown to everyone in the workspace.'
    )
  }
}

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'Atlas migration' },
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Project name')).toBeDisabled()
  }
}

export const WithIcon: Story = {
  args: {
    label: 'Search projects',
    hideLabel: true,
    type: 'search',
    placeholder: 'Search by project, client or owner',
    icon: (
      <svg aria-hidden viewBox='0 0 16 16' className='size-4' fill='none' stroke='currentColor'>
        <circle cx='7' cy='7' r='4.5' strokeWidth='1.5' />
        <path d='m10.5 10.5 3 3' strokeWidth='1.5' strokeLinecap='round' />
      </svg>
    )
  }
}

export const HiddenLabel: Story = {
  args: { label: 'Search projects', hideLabel: true, type: 'search', placeholder: 'Search' }
}

export const LongText: Story = {
  args: {
    label: 'Billing contact for the regional infrastructure modernisation programme',
    defaultValue:
      'procurement-and-vendor-management-team@northwind-holdings-international.example.com',
    hint: 'Invoices, renewal notices and the annual compliance statement are sent to this address.',
    error: 'This address bounced last week. Check the spelling or use another contact.'
  }
}
