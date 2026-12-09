import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn } from 'storybook/test'
import { Button } from '../Button/Button'
import { Card } from './Card'

const meta = {
  component: Card,
  args: {
    title: 'Atlas migration',
    description: 'Move the billing service to the new cluster.',
    children: <p className='text-sm text-fg-muted'>12 of 18 tasks done. Next review on Friday.</p>
  }
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithActionsAndFooter: Story = {
  args: {
    actions: (
      <Button variant='secondary' size='sm'>
        Open
      </Button>
    ),
    footer: 'Updated 2 hours ago'
  }
}

export const Loading: Story = {
  args: { state: { kind: 'loading' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Atlas migration' })).toHaveAttribute(
      'aria-busy',
      'true'
    )
    await expect(canvas.getByText('Loading')).toBeInTheDocument()
  }
}

export const Empty: Story = {
  args: {
    state: {
      kind: 'empty',
      title: 'No tasks yet',
      description: 'Tasks you add to this project show up here.',
      action: <Button size='sm'>Add task</Button>
    }
  }
}

export const Failed: Story = {
  args: {
    state: {
      kind: 'error',
      title: 'Could not load tasks',
      description: 'Check your connection and try again.',
      onRetry: fn()
    }
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Could not load tasks')
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
    if (args.state?.kind === 'error') await expect(args.state.onRetry).toHaveBeenCalledOnce()
  }
}

export const Retrying: Story = {
  args: {
    state: {
      kind: 'error',
      title: 'Could not load tasks',
      description: 'Check your connection and try again.',
      onRetry: fn(),
      retrying: true
    }
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Retrying' })).toBeDisabled()
  }
}

export const LongText: Story = {
  args: {
    title:
      'Regional infrastructure modernisation programme for the northern distribution centres and partner warehouses',
    description:
      'Replace the legacy scheduling system, migrate twelve years of shipment history and retrain every shift supervisor before the peak season begins.',
    actions: (
      <Button variant='secondary' size='sm'>
        Open
      </Button>
    ),
    footer: 'Owned by Margaret Oyelaran-Whitfield, Operations Excellence'
  }
}
