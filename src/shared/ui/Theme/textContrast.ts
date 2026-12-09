import { contrastRatio, MIN_TEXT_CONTRAST, type Rgb } from './contrast'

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

export function lowContrastText(elements: Iterable<Element>): string[] {
  return [...elements].flatMap((element) => {
    const ratio = contrastRatio(
      toRgb(getComputedStyle(element).color),
      toRgb(backgroundOf(element))
    )
    return ratio < MIN_TEXT_CONTRAST ? [`${element.textContent} (${ratio.toFixed(2)})`] : []
  })
}
