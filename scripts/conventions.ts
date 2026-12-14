import { readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { __unstable__loadDesignSystem } from 'tailwindcss'
import ts from 'typescript'

const TOOL_DIRECTIVE =
  /^\/[/*]\s*(@ts-expect-error|oxlint-disable|oxlint-enable|prettier-ignore|\/\s*<reference)/
const LINT_DISABLE = /^\/[/*]\s*oxlint-disable/
const JUSTIFIED_LINT_DISABLE =
  /^\/[/*]\s*oxlint-disable(-next-line|-line)?\s+(?<rules>[\w@][\w@/-]*(\s*,\s*[\w@][\w@/-]*)*)\s+--\s+\S/
const LOCKED_LINT_RULES = new Set(['no-floating-promises', 'no-explicit-any'])
const CLASS_HOLDER = /^(className|classNames)$/
const CLASS_TABLE = /(^|_)CLASS(ES)?$/
const CLASS_FUNCTIONS = new Set(['cx'])
const MARKER_CLASSES = new Set(['group', 'peer'])

export const BANNED_PACKAGES = {
  axios: 'Supply-chain attack in March 2026. Use fetchJson from src/shared/lib.',
  cmdk: 'No release since March 2025. Use Base UI Autocomplete inside Dialog.',
  sonner: 'Use Base UI Toast.',
  '@dnd-kit/core': 'Stopped in 2024. Use @atlaskit/pragmatic-drag-and-drop.',
  'react-beautiful-dnd': 'Archived. Use @atlaskit/pragmatic-drag-and-drop.',
  moment: 'Use Intl.DateTimeFormat or date-fns.',
  lodash: 'Use the platform (structuredClone, Object.groupBy, Array methods).'
} as const

const BANNED = new Map<string, string>(Object.entries(BANNED_PACKAGES))

export interface Violation {
  line: number
  text: string
}

export function findComments(fileName: string, source: string): Violation[] {
  if (fileName.endsWith('.css')) return findCssComments(source)
  return findScriptComments(fileName, source).filter(
    (comment) => !TOOL_DIRECTIVE.test(comment.text)
  )
}

export function findLintDisableProblems(fileName: string, source: string): Violation[] {
  if (fileName.endsWith('.css')) return []
  return findScriptComments(fileName, source).flatMap(({ line, text }) => {
    const problem = lintDisableProblem(text)
    return problem ? [{ line, text: `${text}: ${problem}` }] : []
  })
}

function lintDisableProblem(comment: string): string | undefined {
  if (!LINT_DISABLE.test(comment)) return undefined
  const rules = JUSTIFIED_LINT_DISABLE.exec(comment.replace(/\*\/$/, ''))?.groups?.['rules']
  if (!rules) return 'name the rules and give the reason after --'
  const locked = rules
    .split(',')
    .map((rule) => rule.trim())
    .filter((rule) => LOCKED_LINT_RULES.has(rule.split('/').at(-1) ?? rule))
  return locked.length > 0 ? `${locked.join(', ')} cannot be disabled` : undefined
}

function findScriptComments(fileName: string, source: string): Violation[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  const ranges = new Map<number, ts.CommentRange>()
  const jsxText: ts.Node[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) jsxText.push(node)
    for (const range of [
      ...(ts.getLeadingCommentRanges(source, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(source, node.getEnd()) ?? [])
    ])
      ranges.set(range.pos, range)
    for (const child of node.getChildren(file)) visit(child)
  }
  visit(file)
  const insideJsxText = (pos: number) =>
    jsxText.some((node) => pos >= node.getFullStart() && pos < node.getEnd())
  return [...ranges.values()]
    .filter((range) => !insideJsxText(range.pos))
    .map((range) => ({
      line: file.getLineAndCharacterOfPosition(range.pos).line + 1,
      text: source.slice(range.pos, range.end)
    }))
    .toSorted((a, b) => a.line - b.line)
}

function findCssComments(source: string): Violation[] {
  return [...source.matchAll(/\/\*[\s\S]*?\*\//g)].map((match) => ({
    line: source.slice(0, match.index).split('\n').length,
    text: match[0]
  }))
}

export interface ClassToken {
  line: number
  token: string
}

export function findClassTokens(fileName: string, source: string): ClassToken[] {
  const strings = fileName.endsWith('.css') ? cssApplyLines(source) : classStrings(fileName, source)
  return strings.flatMap(({ line, text }) =>
    text
      .split(/\s+/)
      .filter(Boolean)
      .map((token) => ({ line, token }))
  )
}

function cssApplyLines(source: string): Violation[] {
  return source.split('\n').flatMap((text, index) => {
    const match = /^\s*@apply\s+(.+?);?\s*$/.exec(text)
    return match?.[1] ? [{ line: index + 1, text: match[1] }] : []
  })
}

function holdsClasses(node: ts.Node): boolean {
  if (ts.isJsxAttribute(node)) return CLASS_HOLDER.test(node.name.getText())
  if (ts.isPropertyAssignment(node)) return CLASS_HOLDER.test(node.name.getText())
  if (ts.isVariableDeclaration(node)) return CLASS_TABLE.test(node.name.getText())
  if (ts.isCallExpression(node)) return CLASS_FUNCTIONS.has(node.expression.getText())
  return false
}

const COMPARISONS = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken
])

function isLookupOrComparison(node: ts.Node): boolean {
  const { parent } = node
  if (ts.isElementAccessExpression(parent)) return parent.argumentExpression === node
  if (ts.isBinaryExpression(parent)) return COMPARISONS.has(parent.operatorToken.kind)
  if (ts.isBinaryExpression(node)) return COMPARISONS.has(node.operatorToken.kind)
  return false
}

function classStrings(fileName: string, source: string): Violation[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  const found: Violation[] = []
  const lineOf = (node: ts.Node) => file.getLineAndCharacterOfPosition(node.getStart()).line + 1
  const collect = (node: ts.Node) => {
    if (isLookupOrComparison(node)) return
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      found.push({ line: lineOf(node), text: node.text })
    } else if (ts.isTemplateExpression(node)) {
      found.push({ line: lineOf(node), text: node.head.text })
      for (const span of node.templateSpans) {
        collect(span.expression)
        found.push({ line: lineOf(span.literal), text: span.literal.text })
      }
      return
    }
    ts.forEachChild(node, collect)
  }
  const visit = (node: ts.Node) => {
    if (holdsClasses(node)) {
      collect(node)
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

export type ClassProblem = 'arbitrary' | 'unknown'

export type ClassChecker = (token: string) => ClassProblem | undefined

export async function loadClassChecker(stylesheet: string): Promise<ClassChecker> {
  const require = createRequire(import.meta.url)
  const loadStylesheet = async (id: string, base: string) => {
    const resolved =
      id === 'tailwindcss'
        ? require.resolve('tailwindcss/index.css')
        : path.resolve(base, id.endsWith('.css') ? id : `${id}.css`)
    return {
      path: resolved,
      base: path.dirname(resolved),
      content: await readFile(resolved, 'utf8')
    }
  }
  const designSystem = await __unstable__loadDesignSystem(await readFile(stylesheet, 'utf8'), {
    base: path.dirname(stylesheet),
    loadStylesheet
  })
  return (token) => {
    if (/[[(]/.test(token)) return 'arbitrary'
    if (MARKER_CLASSES.has(token.split('/')[0] ?? token)) return undefined
    return designSystem.candidatesToCss([token])[0] ? undefined : 'unknown'
  }
}

export interface ImportRule {
  from: string
  to: string
  reason: string
}

export function importsOf(fileName: string, source: string): Violation[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  return file.statements.flatMap((statement) =>
    (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
    statement.moduleSpecifier &&
    ts.isStringLiteral(statement.moduleSpecifier)
      ? [
          {
            line: file.getLineAndCharacterOfPosition(statement.getStart()).line + 1,
            text: statement.moduleSpecifier.text
          }
        ]
      : []
  )
}

function featureOf(file: string): string | undefined {
  const match = /^src\/features\/([^/]+)\//.exec(file)
  return match?.[1]
}

export function findBoundaryViolations(file: string, source: string): Violation[] {
  const from = file.split(path.sep).join('/')
  return importsOf(file, source).flatMap((entry) => {
    if (!entry.text.startsWith('.')) return []
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(from), entry.text))
    const reason = boundaryReason(from, target)
    return reason ? [{ line: entry.line, text: `${entry.text}: ${reason}` }] : []
  })
}

function boundaryReason(from: string, target: string): string | undefined {
  if (from.startsWith('src/shared/') && /^src\/(routes|features)\//.test(target))
    return 'shared code cannot import routes or features'
  if (from.startsWith('src/features/') && target.startsWith('src/routes/'))
    return 'features cannot import routes'
  const fromFeature = featureOf(from)
  const targetFeature = featureOf(`${target}/`)
  if (targetFeature && fromFeature !== targetFeature) {
    const entry = `src/features/${targetFeature}`
    if (target !== entry && target !== `${entry}/index`)
      return `import ${entry} through its index, not its internals`
  }
  return undefined
}

export function findBannedPackages(manifest: Record<string, unknown>): string[] {
  return ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']
    .flatMap((field) => Object.keys(asRecord(manifest[field])))
    .flatMap((name) => {
      const reason = BANNED.get(name)
      return reason ? [`${name}: ${reason}`] : []
    })
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {}
}

const CHECKED_EXTENSIONS = new Set(['.ts', '.tsx', '.css'])

export function listSourceFiles(root: string, directories: readonly string[]): string[] {
  return directories.flatMap((directory) =>
    readdirSync(path.join(root, directory), { recursive: true, encoding: 'utf8' })
      .filter((file) => CHECKED_EXTENSIONS.has(path.extname(file)) && !file.endsWith('.gen.ts'))
      .map((file) => path.join(directory, file))
  )
}

export function listRootFiles(root: string): string[] {
  return readdirSync(root).filter((file) => CHECKED_EXTENSIONS.has(path.extname(file)))
}

export function readSource(root: string, file: string): string {
  return readFileSync(path.join(root, file), 'utf8')
}
