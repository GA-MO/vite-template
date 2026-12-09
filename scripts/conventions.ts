import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const TOOL_DIRECTIVE = /^\/[/*]\s*(@ts-expect-error|oxlint-disable|prettier-ignore|\/\s*<reference)/
const ARBITRARY_VALUE = [/[\w-][[(]/, /\/[[(]/, /(?:^|:)!?\[[\w-]+:[^\]]+\]/, /(?:^|:)\[[^\]]+\]:/]

function isArbitraryClass(token: string): boolean {
  return ARBITRARY_VALUE.some((pattern) => pattern.test(token))
}

export interface Violation {
  line: number
  text: string
}

export function findComments(fileName: string, source: string): Violation[] {
  if (fileName.endsWith('.css')) return findCssComments(source)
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
    .filter((comment) => !TOOL_DIRECTIVE.test(comment.text))
    .toSorted((a, b) => a.line - b.line)
}

function findCssComments(source: string): Violation[] {
  return [...source.matchAll(/\/\*[\s\S]*?\*\//g)].map((match) => ({
    line: source.slice(0, match.index).split('\n').length,
    text: match[0]
  }))
}

export function findArbitraryValues(fileName: string, source: string): Violation[] {
  const strings = fileName.endsWith('.css')
    ? cssApplyLines(source)
    : stringLiterals(fileName, source)
  return strings.flatMap(({ line, text }) =>
    text.split(/\s+/).some(isArbitraryClass) ? [{ line, text }] : []
  )
}

function cssApplyLines(source: string): Violation[] {
  return source
    .split('\n')
    .flatMap((text, index) =>
      text.trimStart().startsWith('@apply')
        ? [{ line: index + 1, text: text.trim().replace(/;$/, '') }]
        : []
    )
}

function stringLiterals(fileName: string, source: string): Violation[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  const found: Violation[] = []
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateLiteralToken(node)
    ) {
      found.push({
        line: file.getLineAndCharacterOfPosition(node.getStart()).line + 1,
        text: node.text
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

const CHECKED_EXTENSIONS = new Set(['.ts', '.tsx', '.css'])
const GENERATED = new Set(['routeTree.gen.ts'])

export function listSourceFiles(root: string, directories: readonly string[]): string[] {
  return directories.flatMap((directory) =>
    readdirSync(path.join(root, directory), { recursive: true, encoding: 'utf8' })
      .filter(
        (file) => CHECKED_EXTENSIONS.has(path.extname(file)) && !GENERATED.has(path.basename(file))
      )
      .map((file) => path.join(directory, file))
  )
}

export function readSource(root: string, file: string): string {
  return readFileSync(path.join(root, file), 'utf8')
}
