import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import * as z from 'zod/mini'

const ROOT = path.join(import.meta.dirname, '..')
const README = path.join(ROOT, 'README.md')
const START = '<!-- versions:start -->'
const END = '<!-- versions:end -->'

const manifestSchema = z.object({
  dependencies: z.record(z.string(), z.string()),
  devDependencies: z.record(z.string(), z.string())
})
const latestSchema = z.object({ version: z.string() })

export interface Pin {
  name: string
  registryName: string
  pinned: string
}

export function readPins(manifest: unknown): Pin[] {
  const parsed = manifestSchema.safeParse(manifest)
  if (!parsed.success) throw new Error('package.json must list dependencies and devDependencies')
  const { dependencies, devDependencies } = parsed.data
  return Object.entries({ ...dependencies, ...devDependencies })
    .map(([name, spec]) => toPin(name, spec))
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

function toPin(name: string, spec: string): Pin {
  const alias = /^npm:(@?[^@]+)@(.+)$/.exec(spec)
  if (alias?.[1] && alias[2]) return { name, registryName: alias[1], pinned: alias[2] }
  if (!/^\d+\.\d+\.\d+$/.test(spec))
    throw new Error(`${name} must be pinned to an exact version, got "${spec}"`)
  return { name, registryName: name, pinned: spec }
}

async function latestVersion(registryName: string): Promise<string> {
  const response = await fetch(`https://registry.npmjs.org/${registryName}/latest`)
  if (!response.ok) throw new Error(`npm registry answered ${response.status} for ${registryName}`)
  return latestSchema.parse(await response.json()).version
}

export function renderTable(
  rows: ReadonlyArray<Pin & { latest: string }>,
  checkedOn: string
): string {
  const lines = rows.map(({ name, registryName, pinned, latest }) => {
    const label = name === registryName ? name : `${name} (${registryName})`
    return `| ${label} | ${pinned} | ${pinned === latest ? 'latest' : `**${latest} available**`} |`
  })
  return [
    `Checked against the npm registry on ${checkedOn}.`,
    '',
    '| Package | Pinned | Status |',
    '| --- | --- | --- |',
    ...lines
  ].join('\n')
}

export function replaceSection(readme: string, table: string): string {
  const start = readme.indexOf(START)
  const end = readme.indexOf(END)
  if (start === -1 || end < start) throw new Error(`README.md needs ${START} and ${END} markers`)
  return `${readme.slice(0, start + START.length)}\n\n${table}\n\n${readme.slice(end)}`
}

async function main() {
  const pins = readPins(JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')))
  const rows = await Promise.all(
    pins.map(async (pin) => ({ ...pin, latest: await latestVersion(pin.registryName) }))
  )
  const table = renderTable(rows, new Date().toISOString().slice(0, 10))
  if (process.argv.includes('--write')) {
    writeFileSync(README, replaceSection(readFileSync(README, 'utf8'), table))
    spawnSync('bunx', ['prettier', '--write', README], { cwd: ROOT, stdio: 'inherit' })
    console.log('Updated the version table in README.md')
  } else {
    console.log(table)
  }
  const outdated = rows.filter((row) => row.pinned !== row.latest)
  if (outdated.length > 0) {
    console.error(
      `\n${outdated.length} package(s) behind: ${outdated.map((row) => `${row.name} ${row.pinned} -> ${row.latest}`).join(', ')}`
    )
    process.exitCode = 1
  }
}

if (import.meta.main) await main()
