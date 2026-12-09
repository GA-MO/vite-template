import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const TOOL_DIRECTIVE =
  /^\/[/*]\s*(@ts-expect-error|@ts-ignore|eslint-disable|oxlint-disable|prettier-ignore|\/\s*<reference)/
const ARBITRARY_VALUE =
  /(?:^|\s)!?(?:[\w-]+:)*-?(?:[a-z][\w-]*-)?(?:\[[^\s\]]+\]|\(--[\w-]+\))(?=\s|$)/

export interface Violation {
  line: number
  text: string
}

export function findComments(fileName: string, source: string): Violation[] {
  if (fileName.endsWith('.css')) return findCssComments(source)
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  const seen = new Set<number>()
  const violations: Violation[] = []
  const collect = (ranges: readonly ts.CommentRange[] | undefined) => {
    for (const range of ranges ?? []) {
      if (seen.has(range.pos)) continue
      seen.add(range.pos)
      const text = source.slice(range.pos, range.end)
      if (TOOL_DIRECTIVE.test(text)) continue
      violations.push({ line: file.getLineAndCharacterOfPosition(range.pos).line + 1, text })
    }
  }
  const visit = (node: ts.Node) => {
    collect(ts.getLeadingCommentRanges(source, node.getFullStart()))
    collect(ts.getTrailingCommentRanges(source, node.getEnd()))
    for (const child of node.getChildren(file)) visit(child)
  }
  visit(file)
  return violations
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
    text.split(/\s+/).some((token) => ARBITRARY_VALUE.test(token)) ? [{ line, text }] : []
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
