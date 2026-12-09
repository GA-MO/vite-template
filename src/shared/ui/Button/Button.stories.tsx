import preview from '#storybook/preview'
import { expect, fn } from 'storybook/test'
import { Button } from './Button'

const meta = preview.meta({
  component: Button,
  args: { children: 'Save changes', onClick: fn() }
})

export const Primary = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Save changes' }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  }
})

export const Secondary = meta.story({ args: { variant: 'secondary' } })

export const Ghost = meta.story({ args: { variant: 'ghost', children: 'Cancel' } })

export const Danger = meta.story({ args: { variant: 'danger', children: 'Delete project' } })

export const Small = meta.story({ args: { size: 'sm' } })

export const WithIcon = meta.story({
  args: {
    icon: (
      <svg aria-hidden viewBox='0 0 16 16' className='size-4' fill='currentColor'>
        <path d='M8 3a.75.75 0 0 1 .75.75v3.5h3.5a.75.75 0 0 1 0 1.5h-3.5v3.5a.75.75 0 0 1-1.5 0v-3.5h-3.5a.75.75 0 0 1 0-1.5h3.5v-3.5A.75.75 0 0 1 8 3Z' />
      </svg>
    ),
    children: 'New project'
  }
})

export const Loading = meta.story({
  args: { loading: true, children: 'Saving' },
  play: async ({ canvas }) => {
    const button = canvas.getByRole('button', { name: 'Saving' })
    await expect(button).toBeDisabled()
    await expect(button).toHaveAttribute('aria-busy', 'true')
  }
})

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toBeDisabled()
  }
})

export const LongLabel = meta.story({
  args: {
    children: 'Send the quarterly delivery report to every stakeholder on the distribution list'
  }
})

export const FullWidth = meta.story({ args: { fullWidth: true } })
