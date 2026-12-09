import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import { definePreview } from '@storybook/react-vite'
import { useLayoutEffect, type ReactNode } from 'react'
import '../src/styles.css'

const THEMES = ['default', 'forest', 'ember'] as const

type Theme = (typeof THEMES)[number]

function ThemeScope({ theme, children }: { theme: Theme; children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.documentElement
    if (theme !== 'default') root.dataset['theme'] = theme
    else delete root.dataset['theme']
  }, [theme])
  return children
}

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  globalTypes: {
    theme: {
      description: 'Example theme from src/theme.css',
      toolbar: { title: 'Theme', icon: 'paintbrush', items: [...THEMES], dynamicTitle: true }
    }
  },
  initialGlobals: { theme: 'default' },
  parameters: {
    layout: 'centered',
    a11y: {
      test: 'error',
      config: {
        rules: [
          {
            id: 'aria-hidden-focus',
            selector: '[aria-hidden="true"]:not([data-base-ui-focus-guard])'
          }
        ]
      }
    }
  },
  decorators: [
    (Story, { globals }) => (
      <ThemeScope theme={THEMES.find((theme) => theme === globals['theme']) ?? 'default'}>
        <Story />
      </ThemeScope>
    ),
    (Story, { parameters }) =>
      parameters['layout'] === 'centered' ? (
        <div className='w-md max-w-full p-6'>
          <Story />
        </div>
      ) : (
        <Story />
      )
  ]
})
