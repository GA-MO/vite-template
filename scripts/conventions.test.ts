import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { findArbitraryValues, findComments, listSourceFiles, readSource } from './conventions'

const ROOT = path.join(import.meta.dirname, '..')
const files = listSourceFiles(ROOT, ['src', '.storybook', 'scripts'])
const uiFiles = listSourceFiles(ROOT, ['src', '.storybook'])

describe('findComments', () => {
  it.each([
    ['a line comment', 'const a = 1 // why'],
    ['a block comment', '/* explain */\nconst a = 1'],
    ['a JSX comment', 'const a = <div>{/* note */}</div>'],
    ['a JSDoc block', '/** Adds numbers */\nexport function add() {}']
  ])('flags %s', (_, source) => {
    expect(findComments('sample.tsx', source)).toHaveLength(1)
  })

  it.each([
    ['a URL in a string', "const url = 'https://example.com/a'"],
    ['a ts-expect-error directive', '// @ts-expect-error testing a bad call\nconst a = 1'],
    ['an oxlint directive', '// oxlint-disable-next-line no-console\nconsole.log(1)'],
    ['a regular expression', 'const pattern = /\\/\\*/']
  ])('allows %s', (_, source) => {
    expect(findComments('sample.tsx', source)).toEqual([])
  })

  it('flags CSS comments', () => {
    expect(findComments('styles.css', 'a {}\n/* note */')).toEqual([
      { line: 2, text: '/* note */' }
    ])
  })
})

describe('findArbitraryValues', () => {
  it.each([
    'w-[37px]',
    'hover:bg-[#ff0000]',
    'md:grid-cols-[1fr_auto]',
    'p-(--my-gap)',
    '[mask-type:luminance]',
    '-mt-[3px]',
    '!text-[13px]'
  ])('flags %s', (className) => {
    expect(findArbitraryValues('a.tsx', `const c = 'flex ${className}'`)).toHaveLength(1)
  })

  it.each(['w-full', 'grid-cols-12', 'scale-98', 'w-11/12', 'hidden'])('allows %s', (className) => {
    expect(findArbitraryValues('a.tsx', `const c = 'flex ${className}'`)).toEqual([])
  })

  it('ignores brackets outside string literals', () => {
    expect(findArbitraryValues('a.ts', 'const first = items[0]')).toEqual([])
  })

  it('checks @apply in CSS', () => {
    expect(findArbitraryValues('a.css', 'html {\n  @apply text-[13px];\n}')).toHaveLength(1)
  })
})

describe('project conventions', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(10)
  })

  it.each(files)('%s has no comments', (file) => {
    expect(findComments(file, readSource(ROOT, file))).toEqual([])
  })

  it.each(uiFiles)('%s uses no arbitrary Tailwind values', (file) => {
    expect(findArbitraryValues(file, readSource(ROOT, file))).toEqual([])
  })
})
