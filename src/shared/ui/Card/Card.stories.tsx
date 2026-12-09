import preview from '#storybook/preview'
import { expect, fn } from 'storybook/test'
import { Button } from '../Button/Button'
import { Card } from './Card'

const meta = preview.meta({
  component: Card,
  args: {
    title: 'Atlas migration',
    description: 'Move the billing service to the new cluster.',
    children: <p className='text-sm text-fg-muted'>12 of 18 tasks done. Next review on Friday.</p>
  }
})

const onRetry = fn()

export const Default = meta.story()

export const WithActionsAndFooter = meta.story({
  args: {
    actions: (
      <Button variant='secondary' size='sm'>
        Open
      </Button>
    ),
    footer: 'Updated 2 hours ago'
  }
})

export const Loading = meta.story({
  args: { state: { kind: 'loading' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('article', { name: 'Atlas migration' })).toHaveAttribute(
      'aria-busy',
      'true'
    )
    await expect(canvas.getByText('Loading')).toBeInTheDocument()
  }
})

export const Empty = meta.story({
  args: {
    state: {
      kind: 'empty',
      title: 'No tasks yet',
      description: 'Tasks you add to this project show up here.',
      action: <Button size='sm'>Add task</Button>
    }
  }
})

export const Failed = meta.story({
  args: {
    state: {
      kind: 'error',
      title: 'Could not load tasks',
      description: 'Check your connection and try again.',
      onRetry
    }
  },
  play: async ({ canvas, userEvent }) => {
    onRetry.mockClear()
    await expect(canvas.getByRole('alert')).toHaveTextContent('Could not load tasks')
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }))
    await expect(onRetry).toHaveBeenCalledOnce()
  }
})

export const Retrying = meta.story({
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
})

export const LongText = meta.story({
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
})
