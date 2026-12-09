import type { Preview } from '@storybook/react-vite'
import '../src/styles.css'

const preview: Preview = {
  parameters: {
    layout: 'centered',
    a11y: { test: 'error' }
  },
  decorators: [
    (Story) => (
      <div className='w-full max-w-md p-6'>
        <Story />
      </div>
    )
  ]
}

export default preview
