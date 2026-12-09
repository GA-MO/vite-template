import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import manifest from '../package.json'
import {
  findBannedPackages,
  findBoundaryViolations,
  findClassTokens,
  findComments,
  listRootFiles,
  listSourceFiles,
  loadClassChecker,
  readSource,
  type ClassChecker
} from './conventions'

const ROOT = path.join(import.meta.dirname, '..')
const files = [...listSourceFiles(ROOT, ['src', '.storybook', 'scripts']), ...listRootFiles(ROOT)]
const uiFiles = listSourceFiles(ROOT, ['src', '.storybook'])
const sourceFiles = listSourceFiles(ROOT, ['src'])

let checkClass: ClassChecker

beforeAll(async () => {
  checkClass = await loadClassChecker(path.join(ROOT, 'src/styles.css'))
})

function problems(fileName: string, source: string): string[] {
  return findClassTokens(fileName, source).flatMap(({ line, token }) => {
    const problem = checkClass(token)
    return problem ? [`${line}: ${token} (${problem})`] : []
  })
}

describe('findComments', () => {
  it.each([
    ['a line comment', 'const a = 1 // why'],
    ['a block comment', '/* explain */\nconst a = 1'],
    ['a JSX comment', 'const a = <div>{/* note */}</div>'],
    ['a JSDoc block', '/** Adds numbers */\nexport function add() {}'],
    ['a ts-ignore', '// @ts-ignore\nconst a: string = 1'],
    ['an eslint directive', '// eslint-disable-next-line\nconst a = 1']
  ])('flags %s', (_, source) => {
    expect(findComments('a.tsx', source)).toHaveLength(1)
  })

  it.each([
    ['a URL in a string', "const url = 'https://example.com/a'"],
    ['a ts-expect-error directive', '// @ts-expect-error testing a bad call\nconst a = 1'],
    ['an oxlint directive', '// oxlint-disable-next-line no-console\nconsole.log(1)'],
    ['a prettier directive', '// prettier-ignore\nconst a = 1'],
    ['a regular expression', 'const pattern = /\\/\\*/'],
    ['slashes in JSX text', 'const a = <p>// not a comment</p>']
  ])('allows %s', (_, source) => {
    expect(findComments('a.tsx', source)).toEqual([])
  })

  it('flags CSS comments', () => {
    expect(findComments('a.css', 'a {\n  /* note */\n  color: red;\n}')).toHaveLength(1)
  })
})

describe('class check', () => {
  it.each([
    'w-[37px]',
    'hover:bg-[#ff0000]',
    'p-(--my-gap)',
    '[mask-type:luminance]',
    'text-[13px]!',
    'bg-accent/[0.35]',
    'max-[600px]:flex',
    'data-[state=open]:block',
    '[&>svg]:size-4',
    '*:[&_p]:mt-2',
    '[&[data-state=open]>svg]:rotate-180',
    '[&>[data-slot=icon]]:size-4',
    '[[data-open]_&]:block'
  ])('flags the arbitrary value %s', (token) => {
    expect(problems('a.tsx', `const a = <div className='flex ${token}' />`)).toEqual([
      `1: ${token} (arbitrary)`
    ])
  })

  it.each(['text-blue-500', 'bg-red-50', 'rounded-lg', 'shadow-md', 'font-serif', 'text-'])(
    'flags %s, which the theme does not define',
    (token) => {
      expect(problems('a.tsx', `const a = <div className='flex ${token}' />`)).toEqual([
        `1: ${token} (unknown)`
      ])
    }
  )

  it.each([
    'bg-surface',
    'hover:bg-accent-hover',
    'rounded-card',
    'shadow-popover',
    'md:grid-cols-12',
    'w-11/12',
    'bg-accent/50',
    'motion-safe:animate-pulse',
    'data-highlighted:bg-surface-muted',
    'group',
    'group-data-selected:bg-accent',
    'min-w-anchor',
    'origin-popup'
  ])('allows the theme class %s', (token) => {
    expect(problems('a.tsx', `const a = <div className='${token}' />`)).toEqual([])
  })

  it('reads every place a class can hide', () => {
    const source = [
      "const SIZE_CLASS = { sm: 'text-[13px]' } as const",
      "const a = <div className={cx('flex', isOn && 'bg-[red]')} />",
      "const b = { className: 'p-[3px]' }",
      'const c = <div className={`gap-[5px] ${x}`} />',
      "const d = <DayPicker classNames={{ day: 'm-[2px]' }} />"
    ].join('\n')
    expect(findClassTokens('a.tsx', source).filter(({ token }) => token.includes('['))).toEqual([
      { line: 1, token: 'text-[13px]' },
      { line: 2, token: 'bg-[red]' },
      { line: 3, token: 'p-[3px]' },
      { line: 4, token: 'gap-[5px]' },
      { line: 5, token: 'm-[2px]' }
    ])
  })

  it('ignores prose, selectors and test names', () => {
    const source = [
      "describe('fetchJson()', () => {})",
      "canvasElement.querySelector('input[type=search]')",
      "const message = 'Call retry() again'",
      "const a = <td className={cx('p-4', ALIGN_CLASS[align ?? 'start'], align === 'end' && 'pr-6')} />",
      'const first = items[0]'
    ].join('\n')
    expect(findClassTokens('a.tsx', source).map(({ token }) => token)).toEqual(['p-4', 'pr-6'])
  })

  it('checks @apply in CSS', () => {
    expect(problems('a.css', 'html {\n  @apply text-[13px] bg-canvas;\n}')).toEqual([
      '2: text-[13px] (arbitrary)'
    ])
  })
})

describe('findBoundaryViolations', () => {
  it.each([
    ['src/shared/ui/Card/Card.tsx', '../../../routes/index', /shared code/],
    ['src/shared/lib/cx.ts', '../../features/billing', /shared code/],
    ['src/features/billing/Invoice.tsx', '../../routes/index', /features cannot import routes/],
    ['src/features/billing/Invoice.tsx', '../projects/ProjectRow', /through its index/],
    ['src/routes/index.tsx', '../features/billing/Invoice', /through its index/]
  ])('rejects %s importing %s', (file, specifier, reason) => {
    const [violation] = findBoundaryViolations(file, `import x from '${specifier}'`)
    expect(violation?.text).toMatch(reason)
  })

  it.each([
    ['src/routes/index.tsx', '../features/billing'],
    ['src/routes/index.tsx', '../shared/ui/Card/Card'],
    ['src/features/billing/Invoice.tsx', './InvoiceRow'],
    ['src/features/billing/Invoice.tsx', '../projects'],
    ['src/features/billing/Invoice.tsx', '../../shared/lib/cx'],
    ['src/shared/ui/Card/Card.tsx', '@tanstack/react-query']
  ])('allows %s importing %s', (file, specifier) => {
    expect(findBoundaryViolations(file, `import x from '${specifier}'`)).toEqual([])
  })
})

describe('findBannedPackages', () => {
  it('names every banned package with its replacement', () => {
    expect(
      findBannedPackages({
        dependencies: { axios: '1.22.0', react: '19.3.1' },
        devDependencies: { cmdk: '1.1.1' }
      })
    ).toEqual([
      'axios: Supply-chain attack in March 2026. Use fetchJson from src/shared/lib.',
      'cmdk: No release since March 2025. Use Base UI Autocomplete inside Dialog.'
    ])
  })

  it.each([null, [], 'axios', {}])('reads a malformed manifest %o as empty', (value) => {
    expect(findBannedPackages({ dependencies: value })).toEqual([])
  })
})

describe('project conventions', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(20)
    expect(files).toContain('vite.config.ts')
  })

  it.each(files)('%s has no comments', (file) => {
    expect(findComments(file, readSource(ROOT, file))).toEqual([])
  })

  it.each(uiFiles)('%s uses only theme classes', (file) => {
    expect(problems(file, readSource(ROOT, file))).toEqual([])
  })

  it.each(sourceFiles)('%s respects the import boundaries', (file) => {
    expect(findBoundaryViolations(file, readSource(ROOT, file))).toEqual([])
  })

  it('package.json has no banned packages', () => {
    expect(findBannedPackages(manifest)).toEqual([])
  })
})
