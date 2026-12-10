import * as z from 'zod/mini'
import { fetchJson } from '../lib/fetchJson'
import { BACKEND_PREFIX } from './backend'
import type { paths } from './openapi.gen'

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'

type Operation<Paths, P extends keyof Paths, M extends Method> = Paths[P] extends {
  [K in M]?: infer Op
}
  ? Exclude<Op, undefined>
  : never

type PathFor<Paths, M extends Method> = {
  [P in keyof Paths]: [Operation<Paths, P, M>] extends [never] ? never : P
}[keyof Paths] &
  string

type Nothing = object

type Slot<Key extends string, Value> = [Exclude<Value, undefined>] extends [never]
  ? Nothing
  : undefined extends Value
    ? { [K in Key]?: Exclude<Value, undefined> | undefined }
    : { [K in Key]: Value }

type ParameterOf<Op, Where extends 'path' | 'query'> = Op extends { parameters: infer Parameters }
  ? Where extends keyof Parameters
    ? Parameters[Where]
    : undefined
  : undefined

type JsonOf<Content> = Content[Extract<
  keyof Content,
  'application/json' | `application/${string}+json`
>]

type RequestBodyOf<Op> = Op extends { requestBody?: infer Body }
  ? Body extends { content: infer Content }
    ? JsonOf<Content> | (undefined extends Op['requestBody'] ? undefined : never)
    : undefined
  : undefined

type OptionalKeys<T> = {
  [K in keyof T]-?: Nothing extends Pick<T, K> ? K : never
}[keyof T]

type UndefinedWhenOptional<T> = { [K in Exclude<keyof T, OptionalKeys<T>>]: T[K] } & {
  [K in OptionalKeys<T>]?: T[K] | undefined
}

type QueryOf<Query> = [Exclude<Query, undefined>] extends [never]
  ? undefined
  : UndefinedWhenOptional<Exclude<Query, undefined>> | (undefined extends Query ? undefined : never)

type Flatten<T> = { [K in keyof T]: T[K] }

type EndpointInput<Op> = Flatten<
  Slot<'path', ParameterOf<Op, 'path'>> &
    Slot<'query', QueryOf<ParameterOf<Op, 'query'>>> &
    Slot<'body', RequestBodyOf<Op>> & { signal?: AbortSignal | undefined }
>

type SuccessStatus = 200 | 201 | 202 | 203 | 204 | 205 | 206 | '2XX'

type SuccessResponse<Op> = Op extends { responses: infer Responses }
  ? Responses[Extract<keyof Responses, SuccessStatus>]
  : never

type ResponseBody<Op> =
  SuccessResponse<Op> extends infer Response
    ? Response extends { content: infer Content }
      ? JsonOf<Content>
      : undefined
    : never

type AcceptsEveryResponse<Schema extends z.core.$ZodType, Body> = [Body] extends [z.input<Schema>]
  ? unknown
  : { 'response schema must accept every body the API documents': Body }

type CallArgs<Input> = Nothing extends Input ? [input?: Input] : [input: Input]

interface EndpointDefinition<
  Paths,
  M extends Method,
  P extends PathFor<Paths, M>,
  Schema extends z.core.$ZodType
> {
  method: M
  path: P
  response: Schema & AcceptsEveryResponse<Schema, ResponseBody<Operation<Paths, P, M>>>
}

type Endpoint<
  Paths,
  M extends Method,
  P extends PathFor<Paths, M>,
  Schema extends z.core.$ZodType
> = (...args: CallArgs<EndpointInput<Operation<Paths, P, M>>>) => Promise<z.output<Schema>>

const pathValueSchema = z.union([
  z.string().check(
    z.refine((value) => value !== '' && value !== '.' && value !== '..', {
      message: 'must not be empty, "." or ".."'
    })
  ),
  z.number(),
  z.boolean()
])

const queryScalarSchema = z.union([z.string(), z.number(), z.boolean()])

const callInputSchema = z.object({
  path: z.optional(z.record(z.string(), pathValueSchema)),
  query: z.optional(
    z.record(z.string(), z.optional(z.union([queryScalarSchema, z.array(queryScalarSchema)])))
  ),
  body: z.optional(z.unknown()),
  signal: z.optional(z.instanceof(AbortSignal))
})

type CallInput = z.output<typeof callInputSchema>

export class EndpointInputError extends TypeError {
  override readonly name = 'EndpointInputError'
}

export function endpointsFor<Paths>() {
  return function endpoint<
    M extends Method,
    P extends PathFor<Paths, M>,
    Schema extends z.core.$ZodType
  >(definition: EndpointDefinition<Paths, M, P, Schema>): Endpoint<Paths, M, P, Schema> {
    const { method, path, response } = definition
    return async (...args) => {
      const parsed = z.safeParse(callInputSchema, args[0] ?? {})
      if (!parsed.success)
        throw new EndpointInputError(
          `${method.toUpperCase()} ${path}: ${z.prettifyError(parsed.error)}`
        )
      return send(method, path, response, parsed.data)
    }
  }
}

export const endpoint = endpointsFor<paths>()

async function send<Schema extends z.core.$ZodType>(
  method: Method,
  path: string,
  schema: Schema,
  input: CallInput
): Promise<z.output<Schema>> {
  const hasBody = input.body !== undefined
  return fetchJson(buildUrl(method, path, input), schema, {
    method: method.toUpperCase(),
    headers: hasBody
      ? { accept: 'application/json', 'content-type': 'application/json' }
      : { accept: 'application/json' },
    ...(hasBody ? { body: JSON.stringify(input.body) } : {}),
    ...(input.signal ? { signal: input.signal } : {})
  })
}

function buildUrl(method: Method, path: string, input: CallInput): string {
  const filled = path.replaceAll(/\{([^}]+)\}/g, (_, name: string) => {
    const value = input.path?.[name]
    if (value === undefined)
      throw new EndpointInputError(
        `${method.toUpperCase()} ${path}: missing path parameter "${name}"`
      )
    return encodeURIComponent(String(value))
  })
  const search = new URLSearchParams()
  for (const [name, value] of Object.entries(input.query ?? {})) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) search.append(name, String(item))
    }
  }
  const query = search.toString()
  return `${BACKEND_PREFIX}${filled}${query ? `?${query}` : ''}`
}
