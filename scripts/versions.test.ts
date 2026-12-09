import { describe, expect, it } from 'vitest'
import { readPins, renderTable, replaceSection } from './versions'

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

describe('renderTable', () => {
  it('marks packages that are behind', () => {
    const table = renderTable(
      [
        { name: 'react', registryName: 'react', pinned: '19.3.1', latest: '19.3.1' },
        { name: 'vite', registryName: 'vite', pinned: '8.4.1', latest: '8.4.2' }
      ],
      '2026-12-09'
    )
    expect(table).toContain('| react | 19.3.1 | latest |')
    expect(table).toContain('| vite | 8.4.1 | **8.4.2 available** |')
    expect(table).toContain('2026-12-09')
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
