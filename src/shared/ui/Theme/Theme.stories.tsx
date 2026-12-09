import preview from '#storybook/preview'
import { expect } from 'storybook/test'
import { Button } from '../Button/Button'
import { Card } from '../Card/Card'
import { Field } from '../Field/Field'
import { contrastRatio, MIN_TEXT_CONTRAST, type Rgb } from './contrast'

const SURFACES = [
  { name: 'canvas', className: 'bg-canvas' },
  { name: 'surface', className: 'bg-surface' },
  { name: 'surface-muted', className: 'bg-surface-muted' }
] as const

const SWATCHES = [
  { name: 'canvas', className: 'bg-canvas' },
  { name: 'surface', className: 'bg-surface' },
  { name: 'surface-muted', className: 'bg-surface-muted' },
  { name: 'border', className: 'bg-border' },
  { name: 'border-strong', className: 'bg-border-strong' },
  { name: 'fg', className: 'bg-fg' },
  { name: 'fg-muted', className: 'bg-fg-muted' },
  { name: 'fg-subtle', className: 'bg-fg-subtle' },
  { name: 'accent', className: 'bg-accent' },
  { name: 'accent-hover', className: 'bg-accent-hover' },
  { name: 'accent-active', className: 'bg-accent-active' },
  { name: 'accent-soft', className: 'bg-accent-soft' },
  { name: 'success', className: 'bg-success' },
  { name: 'success-soft', className: 'bg-success-soft' },
  { name: 'warning', className: 'bg-warning' },
  { name: 'warning-soft', className: 'bg-warning-soft' },
  { name: 'danger', className: 'bg-danger' },
  { name: 'danger-hover', className: 'bg-danger-hover' },
  { name: 'danger-soft', className: 'bg-danger-soft' },
  { name: 'overlay', className: 'bg-overlay' }
] as const

const FILLED_TEXT = [
  { name: 'accent-fg on accent', className: 'bg-accent text-accent-fg' },
  { name: 'accent-fg on accent-hover', className: 'bg-accent-hover text-accent-fg' },
  { name: 'danger-fg on danger', className: 'bg-danger text-danger-fg' },
  { name: 'accent on accent-soft', className: 'bg-accent-soft text-accent' },
  { name: 'success on success-soft', className: 'bg-success-soft text-success' },
  { name: 'warning on warning-soft', className: 'bg-warning-soft text-warning' },
  { name: 'danger on danger-soft', className: 'bg-danger-soft text-danger' }
] as const

function ThemeOverview() {
  return (
    <div className='flex flex-col gap-8 bg-canvas p-8'>
      <section className='flex flex-col gap-3'>
        <h2 className='text-sm font-semibold text-fg'>Colour tokens</h2>
        <ul className='grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5'>
          {SWATCHES.map((swatch) => (
            <li key={swatch.name} className='flex items-center gap-2'>
              <span
                className={`size-8 shrink-0 rounded-control ring-1 ring-border ${swatch.className}`}
              />
              <code className='font-mono text-xs text-fg-muted'>{swatch.name}</code>
            </li>
          ))}
        </ul>
      </section>
      <section className='flex flex-col gap-3'>
        <h2 className='text-sm font-semibold text-fg'>Text on every surface</h2>
        <div className='grid gap-3 sm:grid-cols-3'>
          {SURFACES.map((surface) => (
            <div
              key={surface.name}
              className={`flex flex-col gap-1 rounded-card p-4 ring-1 ring-border ${surface.className}`}
            >
              <p className='text-sm text-fg' data-contrast>
                fg on {surface.name}
              </p>
              <p className='text-sm text-fg-muted' data-contrast>
                fg-muted on {surface.name}
              </p>
              <p className='text-sm text-fg-subtle' data-contrast>
                fg-subtle on {surface.name}
              </p>
              <p className='text-sm text-accent' data-contrast>
                accent on {surface.name}
              </p>
              <p className='text-sm text-danger' data-contrast>
                danger on {surface.name}
              </p>
            </div>
          ))}
        </div>
        <div className='flex flex-wrap gap-2'>
          {FILLED_TEXT.map((pair) => (
            <span
              key={pair.name}
              data-contrast
              className={`rounded-control px-3 py-1.5 text-sm ${pair.className}`}
            >
              {pair.name}
            </span>
          ))}
        </div>
      </section>
      <section className='flex flex-col gap-3'>
        <h2 className='text-sm font-semibold text-fg'>Radius, shadow and density</h2>
        <div className='grid gap-4 sm:grid-cols-2'>
          <Card title='Card' description='rounded-card, shadow-card'>
            <div className='flex flex-wrap gap-2'>
              <Button>Primary</Button>
              <Button variant='secondary'>Secondary</Button>
              <Button variant='danger'>Danger</Button>
            </div>
          </Card>
          <Card title='Controls' description='rounded-control, shadow-control'>
            <Field label='Project name' placeholder='Northwind onboarding' />
          </Card>
        </div>
      </section>
    </div>
  )
}

function toRgb(color: string): Rgb {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas 2D is unavailable')
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data
  return [red, green, blue]
}

function backgroundOf(element: Element): string {
  for (let node: Element | null = element; node; node = node.parentElement) {
    const background = getComputedStyle(node).backgroundColor
    if (background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent') return background
  }
  return 'white'
}

function lowContrastText(root: HTMLElement): string[] {
  return [...root.querySelectorAll('[data-contrast]')].flatMap((element) => {
    const ratio = contrastRatio(
      toRgb(getComputedStyle(element).color),
      toRgb(backgroundOf(element))
    )
    return ratio < MIN_TEXT_CONTRAST ? [`${element.textContent} (${ratio.toFixed(2)})`] : []
  })
}

const meta = preview.meta({
  title: 'Theme',
  component: ThemeOverview,
  parameters: { layout: 'fullscreen' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-contrast]').length).toBeGreaterThan(20)
    await expect(lowContrastText(canvasElement)).toEqual([])
  }
})

export const Default = meta.story({ globals: { theme: 'default' } })

export const Forest = meta.story({ globals: { theme: 'forest' } })

export const Ember = meta.story({ globals: { theme: 'ember' } })
