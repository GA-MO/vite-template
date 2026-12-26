import { describe, expect, it } from 'vitest'
import {
  classify,
  isFailure,
  newestAllowed,
  readPins,
  renderTable,
  replaceSection,
  type Packument
} from './checkLatest'

const NOW = new Date('2026-12-10T12:00:00Z')

function packument(latest: string, published: Record<string, string>): Packument {
  return { 'dist-tags': { latest }, time: { created: '2020-01-01T00:00:00Z', ...published } }
}

describe('readPins', () => {
  it('reads exact pins and npm aliases', () => {
    expect(
      readPins({
        dependencies: { react: '19.3.1' },
        devDependencies: { typescript: 'npm:@typescript/typescript6@6.0.2' }
      })
    ).toEqual([
      { name: 'react', registryName: 'react', pinned: '19.3.1' },
      { name: 'typescript', registryName: '@typescript/typescript6', pinned: '6.0.2' }
    ])
  })

  it.each(['^19.3.1', '~1.0.0', 'latest', '*', 'workspace:*', '', 'npm:typescript@^7.0.2'])(
    'rejects the range %o',
    (spec) => {
      expect(() => readPins({ dependencies: { react: spec }, devDependencies: {} })).toThrow(
        /exact version/
      )
    }
  )

  it.each([null, {}, { dependencies: {} }, { dependencies: [], devDependencies: {} }])(
    'rejects a malformed manifest %o',
    (manifest) => {
      expect(() => readPins(manifest)).toThrow(/must list dependencies/)
    }
  )
})

describe('newestAllowed', () => {
  it('returns latest when it is older than the cooldown', () => {
    expect(newestAllowed(packument('2.1.0', { '2.1.0': '2026-11-01T00:00:00Z' }), NOW)).toBe(
      '2.1.0'
    )
  })

  it('steps back to the newest release in the same major that passed the cooldown', () => {
    const doc = packument('2.1.2', {
      '1.9.9': '2026-12-01T00:00:00Z',
      '2.0.0': '2026-11-01T00:00:00Z',
      '2.1.1': '2026-12-02T00:00:00Z',
      '2.1.2': '2026-12-08T00:00:00Z',
      '2.2.0-beta.1': '2026-11-20T00:00:00Z'
    })
    expect(newestAllowed(doc, NOW)).toBe('2.1.1')
  })

  it('ignores versions above latest, such as a newer backport line', () => {
    const doc = packument('2.0.0', {
      '2.0.0': '2026-11-01T00:00:00Z',
      '2.0.9': '2026-11-02T00:00:00Z'
    })
    expect(newestAllowed(doc, NOW)).toBe('2.0.0')
  })

  it('stays on the last major while the whole new one is younger than the cooldown', () => {
    const doc = packument('3.0.0', {
      '2.4.0': '2026-11-01T00:00:00Z',
      '3.0.0': '2026-12-09T00:00:00Z'
    })
    expect(newestAllowed(doc, NOW)).toBe('2.4.0')
  })

  it('takes latest when nothing of the package has passed the cooldown', () => {
    expect(newestAllowed(packument('1.0.0', { '1.0.0': '2026-12-09T00:00:00Z' }), NOW)).toBe(
      '1.0.0'
    )
  })

  it('refuses a prerelease latest tag', () => {
    expect(() => newestAllowed(packument('3.0.0-rc.1', {}), NOW)).toThrow(/not a release/)
  })
})

describe('classify', () => {
  it.each([
    ['2.1.1', '2.1.1', '2.1.1', 'latest'],
    ['2.1.1', '2.1.2', '2.1.1', 'cooldown'],
    ['2.4.0', '3.0.0', '2.4.0', 'cooldown'],
    ['2.1.0', '2.1.2', '2.1.1', 'patch-behind'],
    ['2.1.2', '2.1.2', '2.1.1', 'too-new'],
    ['1.9.9', '2.1.2', '2.1.1', 'major-behind']
  ])('pinned %s with latest %s and allowed %s is %s', (pinned, latest, allowed, kind) => {
    expect(classify(pinned, latest, allowed).kind).toBe(kind)
  })

  it('fails only for a major behind or a pin inside the cooldown', () => {
    expect(isFailure({ kind: 'major-behind', latest: '2.0.0' })).toBe(true)
    expect(isFailure({ kind: 'too-new', allowed: '2.0.0' })).toBe(true)
    expect(isFailure({ kind: 'patch-behind', allowed: '2.0.1' })).toBe(false)
    expect(isFailure({ kind: 'cooldown', latest: '2.0.1' })).toBe(false)
  })

  it('refuses versions it cannot compare', () => {
    expect(() => classify('next', '2.0.0', '2.0.0')).toThrow(/cannot compare/)
  })
})

describe('renderTable', () => {
  it('names the version and status of every package', () => {
    const table = renderTable(
      [
        {
          name: 'react',
          registryName: 'react',
          pinned: '19.3.1',
          latest: '19.3.1',
          allowed: '19.3.1',
          status: { kind: 'latest' }
        },
        {
          name: 'vite',
          registryName: 'vite',
          pinned: '7.0.0',
          latest: '8.4.2',
          allowed: '8.4.1',
          status: { kind: 'major-behind', latest: '8.4.2' }
        }
      ],
      '2026-12-10'
    )
    expect(table).toContain('| react | 19.3.1 | 19.3.1 | latest |')
    expect(table).toContain('| vite | 7.0.0 | 8.4.2 | **major behind 8.4.2** |')
    expect(table).toContain('2026-12-10')
  })
})

describe('replaceSection', () => {
  const readme = 'intro\n<!-- versions:start -->\nold\n<!-- versions:end -->\noutro'

  it('replaces only the marked section', () => {
    expect(replaceSection(readme, 'new')).toBe(
      'intro\n<!-- versions:start -->\n\nnew\n\n<!-- versions:end -->\noutro'
    )
  })

  it('fails loudly without markers', () => {
    expect(() => replaceSection('no markers', 'new')).toThrow(/markers/)
  })
})
