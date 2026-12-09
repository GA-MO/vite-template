import preview from '#storybook/preview'
import { expect, fn, screen, waitFor } from 'storybook/test'
import { Button } from '../Button/Button'
import { Dialog, DialogClose } from './Dialog'

const onDelete = fn()

const meta = preview.meta({
  component: Dialog,
  args: {
    title: 'Archive project',
    description: 'Archived projects leave the list but keep their history.',
    trigger: <Button variant='secondary'>Archive</Button>,
    children: (
      <p className='text-sm text-fg-muted'>
        Atlas billing migration has 3 open tasks. They will be closed.
      </p>
    )
  }
})

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Archive' }))
    const dialog = await screen.findByRole('dialog', { name: 'Archive project' })
    await expect(dialog).toHaveAccessibleDescription(
      'Archived projects leave the list but keep their history.'
    )
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  }
})

export const WithActions = meta.story({
  args: {
    title: 'Delete project',
    description: 'This cannot be undone.',
    trigger: <Button variant='danger'>Delete</Button>,
    actions: (
      <>
        <DialogClose render={<Button variant='secondary'>Cancel</Button>} />
        <Button variant='danger' onClick={onDelete}>
          Delete project
        </Button>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    onDelete.mockClear()
    await userEvent.click(canvas.getByRole('button', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }))
    await expect(onDelete).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  }
})

export const Open = meta.story({ args: { open: true, trigger: undefined } })

export const LongText = meta.story({
  args: {
    open: true,
    trigger: undefined,
    title: 'Regional infrastructure modernisation for the northern distribution network',
    description:
      'Meridian Freight & Warehousing Cooperative asked for a full review of every depot before the contract renews.',
    children: (
      <div className='flex flex-col gap-3 text-sm text-fg-muted'>
        {Array.from({ length: 12 }, (_, index) => (
          <p key={index}>
            Depot {index + 1}: inspect loading bays, replace scanners and confirm the new routing
            schedule with the regional lead.
          </p>
        ))}
      </div>
    )
  }
})
