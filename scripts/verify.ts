import { spawn } from 'node:child_process'
import { existsSync, openSync, readFileSync, readdirSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { connect, createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium, type Page } from 'playwright'
import * as z from 'zod/mini'

const USAGE = `Usage:
  bun run verify start [--port N] [--api-url URL | --bun-backend DIR] [--storybook]
  bun run verify doctor
  bun run verify shot <path> [--name NAME] [--widths 375,768,1280] [--port N]
                             [--wait TEXT] [--click NAME] [--fill LABEL=VALUE] ...
  bun run verify stop [--port N]`

const ROOT = path.join(import.meta.dirname, '..')
const RUN_DIR = path.join(ROOT, '.verify/run')
const EVIDENCE_DIR = path.join(ROOT, '.verify/evidence')
const SOCKET_SHIM = path.join(import.meta.dirname, 'bunSocket.ts')
const DEFAULT_WIDTHS = [375, 768, 1280]
const SHOT_HEIGHT = 900
const START_TIMEOUT_MS = 60_000
const STEP_TIMEOUT_MS = 15_000
const STOP_TIMEOUT_MS = 10_000
const POLL_MS = 250

export class VerifyInputError extends Error {
  override readonly name = 'VerifyInputError'
}

export type Backend =
  { kind: 'sample' } | { kind: 'url'; url: string } | { kind: 'bun'; dir: string }

export type Step =
  | { kind: 'wait'; text: string }
  | { kind: 'click'; name: string }
  | { kind: 'fill'; label: string; value: string }

export type Command =
  | { kind: 'start'; port: number | undefined; target: 'app' | 'storybook'; backend: Backend }
  | { kind: 'doctor' }
  | {
      kind: 'shot'
      port: number | undefined
      path: string
      name: string
      widths: number[]
      steps: Step[]
    }
  | { kind: 'stop'; port: number | undefined }

const runSchema = z.object({
  pid: z.number(),
  port: z.number(),
  target: z.enum(['app', 'storybook']),
  backend: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('sample') }),
    z.object({ kind: z.literal('url'), url: z.string() }),
    z.object({
      kind: z.literal('bun'),
      dir: z.string(),
      pid: z.number(),
      socketDir: z.string()
    })
  ]),
  startedAt: z.string()
})

type Run = z.infer<typeof runSchema>

const VALUE_FLAGS = new Set([
  '--port',
  '--api-url',
  '--bun-backend',
  '--name',
  '--widths',
  '--wait',
  '--click',
  '--fill'
])
const SWITCH_FLAGS = new Set(['--storybook'])
const STEP_FLAGS = new Set(['--wait', '--click', '--fill'])
const FLAGS_BY_COMMAND: Record<Command['kind'], ReadonlySet<string>> = {
  start: new Set(['--port', '--api-url', '--bun-backend', '--storybook']),
  doctor: new Set(),
  shot: new Set(['--port', '--name', '--widths', '--wait', '--click', '--fill']),
  stop: new Set(['--port'])
}

interface Flag {
  flag: string
  value: string
}

function isCommandKind(value: string | undefined): value is Command['kind'] {
  return value === 'start' || value === 'doctor' || value === 'shot' || value === 'stop'
}

export function parseCommand(
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>
): Command {
  const [kind, ...rest] = args
  if (!isCommandKind(kind))
    throw new VerifyInputError(
      `${kind === undefined ? 'Pass a command.' : `Unknown command "${kind}".`}\n${USAGE}`
    )
  const allowed = FLAGS_BY_COMMAND[kind]
  const flags: Flag[] = []
  const positional: string[] = []
  for (let index = 0; index < rest.length; index++) {
    const token = rest[index] ?? ''
    if (!token.startsWith('--')) {
      positional.push(token)
      continue
    }
    if (!allowed.has(token))
      throw new VerifyInputError(`"${kind}" does not take ${token}.\n${USAGE}`)
    if (SWITCH_FLAGS.has(token)) {
      flags.push({ flag: token, value: '' })
      continue
    }
    const value = rest[index + 1]
    if (!VALUE_FLAGS.has(token) || value === undefined || value.startsWith('--'))
      throw new VerifyInputError(`${token} needs a value.\n${USAGE}`)
    flags.push({ flag: token, value })
    index++
  }
  const single = (flag: string): string | undefined => {
    const found = flags.filter((entry) => entry.flag === flag)
    if (found.length > 1 && !STEP_FLAGS.has(flag))
      throw new VerifyInputError(`Pass ${flag} once, got it ${found.length} times.`)
    return found[0]?.value
  }
  const portFlag = single('--port')
  const port = portFlag === undefined ? undefined : parsePort(portFlag, '--port')

  if (kind === 'shot') {
    if (positional.length !== 1)
      throw new VerifyInputError(`Pass one path to open, such as /notes.\n${USAGE}`)
    const target = parsePath(positional[0] ?? '')
    const nameFlag = single('--name')
    const widthsFlag = single('--widths')
    return {
      kind,
      port,
      path: target,
      name: nameFlag === undefined ? nameFromPath(target) : parseName(nameFlag),
      widths: widthsFlag === undefined ? DEFAULT_WIDTHS : parseWidths(widthsFlag),
      steps: flags.filter((entry) => STEP_FLAGS.has(entry.flag)).map(parseStep)
    }
  }
  if (positional.length > 0)
    throw new VerifyInputError(`"${kind}" takes no arguments, got "${positional.join(' ')}".`)
  if (kind === 'doctor') return { kind }
  if (kind === 'stop') return { kind, port }

  const apiUrl = single('--api-url')
  const bunBackend = single('--bun-backend')
  const isStorybook = single('--storybook') !== undefined
  if (apiUrl !== undefined && bunBackend !== undefined)
    throw new VerifyInputError('Pass --api-url or --bun-backend, not both.')
  if (isStorybook && (apiUrl !== undefined || bunBackend !== undefined))
    throw new VerifyInputError(
      'Storybook does not call the backend. Drop --api-url or --bun-backend.'
    )
  return {
    kind,
    port: port ?? (env['TWIN_PORT'] ? parsePort(env['TWIN_PORT'], 'TWIN_PORT') : undefined),
    target: isStorybook ? 'storybook' : 'app',
    backend: parseBackend(apiUrl, bunBackend)
  }
}

function parseBackend(apiUrl: string | undefined, bunBackend: string | undefined): Backend {
  if (apiUrl !== undefined) {
    if (!URL.canParse(apiUrl) || !/^https?:$/.test(new URL(apiUrl).protocol))
      throw new VerifyInputError(
        `--api-url must be an http or https URL, such as http://localhost:3000. Got "${apiUrl}".`
      )
    return { kind: 'url', url: apiUrl }
  }
  if (bunBackend !== undefined) {
    if (bunBackend.trim() === '') throw new VerifyInputError('--bun-backend needs a directory.')
    return { kind: 'bun', dir: path.resolve(bunBackend) }
  }
  return { kind: 'sample' }
}

export function parsePort(raw: string, source: string): number {
  if (!/^\d+$/.test(raw.trim()))
    throw new VerifyInputError(`${source} must be a whole number from 1024 to 65535. Got "${raw}".`)
  const port = Number(raw.trim())
  if (port < 1024 || port > 65_535)
    throw new VerifyInputError(`${source} must be from 1024 to 65535. Got ${port}.`)
  return port
}

export function parsePath(raw: string): string {
  if (!raw.startsWith('/') || raw.startsWith('//'))
    throw new VerifyInputError(
      `Pass a path on the app, starting with one slash, such as /notes?state=error. Got "${raw}".`
    )
  return raw
}

export function parseWidths(raw: string): number[] {
  const widths = raw.split(',').map((entry) => entry.trim())
  if (widths.some((entry) => !/^\d+$/.test(entry)))
    throw new VerifyInputError(`--widths takes whole numbers such as 375,768,1280. Got "${raw}".`)
  const numbers = [...new Set(widths.map(Number))]
  const outside = numbers.find((width) => width < 240 || width > 3840)
  if (outside !== undefined)
    throw new VerifyInputError(`Each width must be from 240 to 3840 pixels. Got ${outside}.`)
  return numbers
}

export function parseName(raw: string): string {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(raw))
    throw new VerifyInputError(
      `--name takes lowercase letters, digits and dashes, such as notes-error. Got "${raw}".`
    )
  return raw
}

export function nameFromPath(target: string): string {
  const slug = target
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, 64)
  return slug === '' ? 'home' : slug
}

function parseStep({ flag, value }: Flag): Step {
  if (value.trim() === '') throw new VerifyInputError(`${flag} needs non-empty text.`)
  if (flag === '--wait') return { kind: 'wait', text: value }
  if (flag === '--click') return { kind: 'click', name: value }
  const separator = value.indexOf('=')
  const label = value.slice(0, separator).trim()
  if (separator === -1 || label === '')
    throw new VerifyInputError(
      `--fill takes LABEL=VALUE, such as "Search projects=atlas". Got "${value}".`
    )
  return { kind: 'fill', label, value: value.slice(separator + 1) }
}

function runFile(port: number): string {
  return path.join(RUN_DIR, `${port}.json`)
}

function isAlive(pid: number): boolean {
  if (pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function readRuns(): Run[] {
  if (!existsSync(RUN_DIR)) return []
  return readdirSync(RUN_DIR)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => {
      const parsed = z.safeParse(
        runSchema,
        safeJson(readFileSync(path.join(RUN_DIR, file), 'utf8'))
      )
      return parsed.success ? [parsed.data] : []
    })
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function isPortTaken(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ port, host: 'localhost' })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

function canConnectToSocket(socketPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ path: socketPath })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}

function spawnDetached(
  command: string,
  args: string[],
  cwd: string,
  logFile: string,
  env: NodeJS.ProcessEnv
) {
  const log = openSync(logFile, 'w')
  const child = spawn(command, args, { cwd, env, detached: true, stdio: ['ignore', log, log] })
  child.unref()
  if (child.pid === undefined) throw new Error(`Could not start ${command}. See ${logFile}.`)
  return child.pid
}

async function poll(check: () => boolean | Promise<boolean>, deadline: number): Promise<boolean> {
  if (await check()) return true
  if (Date.now() > deadline) return false
  await sleep(POLL_MS)
  return poll(check, deadline)
}

async function waitFor(check: () => Promise<boolean>, pid: number, what: string, logFile: string) {
  const isReady = await poll(
    async () => !isAlive(pid) || (await check()),
    Date.now() + START_TIMEOUT_MS
  )
  if (!isAlive(pid)) throw new Error(`${what} exited while starting:\n${await tail(logFile)}`)
  if (!isReady)
    throw new Error(
      `${what} was not ready after ${START_TIMEOUT_MS / 1000} s:\n${await tail(logFile)}`
    )
}

async function tail(file: string): Promise<string> {
  const text = await readFile(file, 'utf8').catch(() => '')
  return text.split('\n').slice(-20).join('\n')
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function answers(url: string, marker: string): Promise<boolean> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
    return response.ok && (await response.text()).includes(marker)
  } catch {
    return false
  }
}

function readyCheck(run: Pick<Run, 'port' | 'target'>) {
  const base = `http://localhost:${run.port}`
  return run.target === 'app'
    ? answers(`${base}/`, 'id="root"')
    : answers(`${base}/iframe.html`, 'storybook-root')
}

function socketConfig(socketPath: string): string {
  return `import { mergeConfig } from 'vite'
import base from ${JSON.stringify(path.join(ROOT, 'vite.config.ts'))}

export default (env) =>
  mergeConfig(base(env), {
    server: {
      proxy: { '^/backend/': { target: { socketPath: ${JSON.stringify(socketPath)} }, changeOrigin: false } }
    }
  })
`
}

async function start(command: Extract<Command, { kind: 'start' }>) {
  const port = command.port ?? (await freePort())
  const existing = readRuns().find((run) => run.port === port)
  if (existing && isAlive(existing.pid)) {
    console.log(`Already running on http://localhost:${port} (${describeRun(existing)}).`)
    console.log('Run bun run verify stop first to start it another way.')
    return
  }
  if (existing) await removeRun(existing)
  if (await isPortTaken(port))
    throw new VerifyInputError(
      `Something this run did not start answers on port ${port}. Pass another --port.`
    )
  await mkdir(RUN_DIR, { recursive: true })
  const run: Run = {
    pid: 0,
    port,
    target: command.target,
    backend: { kind: 'sample' },
    startedAt: new Date().toISOString()
  }
  try {
    await launch(command, run)
  } catch (error) {
    await stopRun(run)
    throw error
  }
  console.log(`Ready: http://localhost:${port} (${describeRun(run)}).`)
  console.log(`Log: ${path.relative(ROOT, path.join(RUN_DIR, `${port}.log`))}`)
}

async function launch(command: Extract<Command, { kind: 'start' }>, run: Run) {
  const { port } = run
  const env: NodeJS.ProcessEnv = { ...process.env }
  const viteArgs = ['--port', String(port), '--strictPort']
  if (command.backend.kind === 'url') {
    env['API_URL'] = command.backend.url
    run.backend = command.backend
  }
  if (command.backend.kind === 'bun') {
    if (!existsSync(path.join(command.backend.dir, 'package.json')))
      throw new VerifyInputError(
        `${command.backend.dir} has no package.json. Pass the backend's checkout.`
      )
    const socketDir = await mkdtemp(path.join(tmpdir(), 'vite-verify-'))
    const socketPath = path.join(socketDir, 'backend.sock')
    run.backend = { kind: 'bun', dir: command.backend.dir, pid: 0, socketDir }
    await saveRun(run)
    const backendLog = path.join(RUN_DIR, `${port}.backend.log`)
    run.backend.pid = spawnDetached('bun', ['run', 'dev'], command.backend.dir, backendLog, {
      ...process.env,
      VERIFY_BACKEND_SOCKET: socketPath,
      BUN_OPTIONS: `--preload=${SOCKET_SHIM}`
    })
    await saveRun(run)
    await waitFor(() => canConnectToSocket(socketPath), run.backend.pid, 'The backend', backendLog)
    const configFile = path.join(RUN_DIR, `${port}.vite.config.mjs`)
    await writeFile(configFile, socketConfig(socketPath))
    viteArgs.push('--config', configFile)
  }
  const isApp = command.target === 'app'
  const logFile = path.join(RUN_DIR, `${port}.log`)
  const binary = path.join(ROOT, 'node_modules/.bin', isApp ? 'vite' : 'storybook')
  const args = isApp ? viteArgs : ['dev', '--port', String(port), '--exact-port', '--ci']
  run.pid = spawnDetached(binary, args, ROOT, logFile, env)
  await saveRun(run)
  await waitFor(() => readyCheck(run), run.pid, isApp ? 'Vite' : 'Storybook', logFile)
}

function describeRun(run: Run): string {
  if (run.target === 'storybook') return 'Storybook'
  if (run.backend.kind === 'url') return `app, /backend → ${run.backend.url}`
  if (run.backend.kind === 'bun') return `app, /backend → bun run dev in ${run.backend.dir}`
  return 'app, sample data; /backend → API_URL or http://localhost:3000'
}

async function saveRun(run: Run) {
  await writeFile(runFile(run.port), `${JSON.stringify(run, null, 2)}\n`)
}

async function removeRun(run: Run) {
  await rm(runFile(run.port), { force: true })
  await rm(path.join(RUN_DIR, `${run.port}.log`), { force: true })
  await rm(path.join(RUN_DIR, `${run.port}.backend.log`), { force: true })
  await rm(path.join(RUN_DIR, `${run.port}.vite.config.mjs`), { force: true })
  if (run.backend.kind === 'bun') await rm(run.backend.socketDir, { recursive: true, force: true })
}

async function killGroup(pid: number) {
  if (pid <= 0 || !isAlive(pid)) return
  const signal = (name: NodeJS.Signals) => {
    try {
      process.kill(-pid, name)
    } catch {
      return
    }
  }
  signal('SIGTERM')
  const hasExited = await poll(() => !isAlive(pid), Date.now() + STOP_TIMEOUT_MS)
  if (!hasExited) signal('SIGKILL')
}

async function stopRun(run: Run) {
  await killGroup(run.pid)
  if (run.backend.kind === 'bun') await killGroup(run.backend.pid)
  await removeRun(run)
  return !(await isPortTaken(run.port))
}

async function stop(port: number | undefined) {
  const runs = readRuns().filter((run) => port === undefined || run.port === port)
  if (runs.length === 0) {
    console.log(
      port === undefined ? 'Nothing to stop.' : `Nothing this skill started runs on ${port}.`
    )
    return
  }
  const results = await Promise.all(runs.map(async (run) => ({ run, isFree: await stopRun(run) })))
  for (const { run, isFree } of results)
    console.log(
      isFree
        ? `Stopped ${describeRun(run)} on port ${run.port}.`
        : `Stopped what this skill started, but something still answers on port ${run.port}.`
    )
}

async function doctor() {
  const runs = readRuns()
  if (runs.length === 0) {
    console.log('Nothing is running. Start it with bun run verify start.')
    process.exitCode = 1
    return
  }
  const reports = await Promise.all(runs.map(checkRun))
  for (const { run, checks } of reports) {
    console.log(`Port ${run.port}: ${describeRun(run)}, started ${run.startedAt}`)
    for (const [label, isOk] of checks) console.log(`  ${isOk ? 'ok  ' : 'FAIL'} ${label}`)
    if (checks.some(([, isOk]) => !isOk)) process.exitCode = 1
  }
}

async function checkRun(run: Run) {
  const checks: [string, boolean][] = [
    [`process ${run.pid} is alive`, isAlive(run.pid)],
    [`http://localhost:${run.port} serves the ${run.target}`, await readyCheck(run)]
  ]
  if (run.backend.kind === 'bun')
    checks.push([`backend process ${run.backend.pid} is alive`, isAlive(run.backend.pid)])
  if (run.target === 'app' && run.backend.kind !== 'sample') {
    const status = await fetch(`http://localhost:${run.port}/backend/`, {
      signal: AbortSignal.timeout(5000)
    })
      .then((response) => response.status)
      .catch(() => 0)
    checks.push([
      `/backend reaches the backend (status ${status}; 502 means it does not answer)`,
      status !== 0 && status !== 502
    ])
  }
  return { run, checks }
}

async function runSteps(page: Page, steps: readonly Step[]): Promise<void> {
  const [step, ...rest] = steps
  if (step === undefined) return
  await runStep(page, step)
  return runSteps(page, rest)
}

function describeError(error: unknown): string {
  return error instanceof Error ? (error.message.split('\n')[0] ?? error.name) : String(error)
}

async function runStep(page: Page, step: Step) {
  const options = { timeout: STEP_TIMEOUT_MS }
  if (step.kind === 'wait') {
    await page
      .getByText(step.text)
      .first()
      .waitFor({ state: 'visible', ...options })
    return
  }
  if (step.kind === 'click') {
    const target = page
      .getByRole('button', { name: step.name })
      .or(page.getByRole('link', { name: step.name }))
      .first()
    await target.click(options)
    return
  }
  await page.getByLabel(step.label).first().fill(step.value, options)
}

function pickRun(port: number | undefined): Run {
  const runs = readRuns().filter((run) => isAlive(run.pid))
  const run = port === undefined ? runs[0] : runs.find((entry) => entry.port === port)
  if (!run)
    throw new VerifyInputError(
      'Nothing this skill started is running. Run bun run verify start first.'
    )
  if (port === undefined && runs.length > 1)
    throw new VerifyInputError(
      `Several runs are up (${runs.map((entry) => entry.port).join(', ')}). Pass --port.`
    )
  return run
}

interface Observation {
  width: number
  line: string
}

function byWidth(a: Observation, b: Observation) {
  return a.width - b.width
}

function oneLine(text: string): string {
  return text
    .replaceAll(/%[osdifcO]/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .slice(0, 240)
}

async function shot(command: Extract<Command, { kind: 'shot' }>) {
  const run = pickRun(command.port)
  const url = new URL(command.path, `http://localhost:${run.port}`)
  await mkdir(EVIDENCE_DIR, { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome' })
  const requests: Observation[] = []
  const problems: Observation[] = []
  const files: Observation[] = []
  const widest = Math.max(...command.widths)
  try {
    await Promise.all(
      command.widths.map(async (width) => {
        const context = await browser.newContext({ viewport: { width, height: SHOT_HEIGHT } })
        const page = await context.newPage()
        page.on('response', (response) => {
          const { pathname, search, origin } = new URL(response.url())
          if (
            origin === url.origin &&
            (/^\/(backend|api)\//.test(pathname) || response.status() >= 400)
          )
            requests.push({
              width,
              line: `${response.request().method()} ${pathname}${search} → ${response.status()}`
            })
        })
        page.on('console', (message) => {
          if (message.type() === 'error')
            problems.push({ width, line: `console error: ${oneLine(message.text())}` })
        })
        page.on('pageerror', (error) =>
          problems.push({ width, line: `page error: ${oneLine(error.message)}` })
        )
        await page.goto(url.href)
        if (command.steps.length === 0) await page.waitForLoadState('networkidle')
        try {
          await runSteps(page, command.steps)
        } catch (error) {
          const file = path.join(EVIDENCE_DIR, `${command.name}-${width}-failed.png`)
          await page.screenshot({ path: file, fullPage: true })
          throw new Error(
            `At ${width}px: ${describeError(error)} Screen: ${path.relative(ROOT, file)}`,
            { cause: error }
          )
        }
        const file = path.join(EVIDENCE_DIR, `${command.name}-${width}.png`)
        await page.screenshot({ path: file, fullPage: true })
        files.push({ width, line: `Screenshot: ${path.relative(ROOT, file)}` })
        if (width === widest) {
          const ariaFile = path.join(EVIDENCE_DIR, `${command.name}.aria.yml`)
          await writeFile(ariaFile, `${await page.locator('body').ariaSnapshot()}\n`)
          files.push({
            width: Infinity,
            line: `Accessibility tree: ${path.relative(ROOT, ariaFile)}`
          })
        }
        await context.close()
      })
    )
  } finally {
    await browser.close()
  }
  const withWidth = ({ width, line }: Observation) => `${width}px ${line}`
  const logFile = path.join(EVIDENCE_DIR, `${command.name}.log`)
  const steps = command.steps.map((step) => JSON.stringify(step)).join(' ')
  await writeFile(
    logFile,
    `${[
      `${url.href} (${describeRun(run)})`,
      `steps: ${steps || 'none, waited for network idle'}`,
      ...requests.toSorted(byWidth).map(withWidth),
      ...problems.toSorted(byWidth).map(withWidth)
    ].join('\n')}\n`
  )
  for (const { line } of files.toSorted(byWidth)) console.log(line)
  console.log(`Requests and errors: ${path.relative(ROOT, logFile)}`)
  for (const entry of requests.toSorted(byWidth)) console.log(`  ${withWidth(entry)}`)
  if (problems.length > 0)
    console.log(`  ${problems.length} console or page errors, listed in that log.`)
}

async function main(command: Command) {
  if (command.kind === 'start') return start(command)
  if (command.kind === 'doctor') return doctor()
  if (command.kind === 'shot') return shot(command)
  return stop(command.port)
}

if (import.meta.main) {
  try {
    await main(parseCommand(process.argv.slice(2), process.env))
  } catch (error) {
    if (!(error instanceof Error)) throw error
    console.error(
      error instanceof VerifyInputError ? error.message : `${error.name}: ${error.message}`
    )
    process.exitCode = 1
  }
}
