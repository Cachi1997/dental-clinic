import { z } from 'zod'

const CONNECTION_ERROR = 'No se pudo conectar con el servidor'
const UNEXPECTED_ERROR = 'Ocurrió un error inesperado. Intentá de nuevo.'
const INVALID_DATA = 'Revisá los datos ingresados'

// The API answers errors as { message } (404, 409) or as
// { errors: { field: message } } (400). Both are optional because the body may
// have either shape, or not be JSON at all.
const errorBodySchema = z.object({
  message: z.string().optional(),
  errors: z.record(z.string(), z.string()).optional(),
})

// The message is always in Spanish and safe to show to the user. A status of 0
// means that there was no response.
export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string>

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  // Anything goes as JSON, except a FormData, which can have files.
  body?: unknown
}

const readJson = (response: Response): Promise<unknown> =>
  response.json().catch(() => null)

const toApiError = async (response: Response) => {
  // Messages of 5xx responses are in English and meant for developers.
  if (response.status >= 500) {
    return new ApiError(response.status, UNEXPECTED_ERROR)
  }

  const { data } = errorBodySchema.safeParse(await readJson(response))
  const fallback = data?.errors ? INVALID_DATA : UNEXPECTED_ERROR
  return new ApiError(response.status, data?.message ?? fallback, data?.errors)
}

export const request = async <T>(
  path: string,
  schema: z.ZodType<T>,
  { method = 'GET', body }: RequestOptions = {},
): Promise<T> => {
  const isJson = body !== undefined && !(body instanceof FormData)

  // fetch only rejects when there is no response: a 404 or a 500 resolves.
  const response = await fetch(`/api${path}`, {
    method,
    // The browser writes the type of a form, because it includes a separator.
    headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
    body: isJson ? JSON.stringify(body) : body,
  }).catch(() => {
    throw new ApiError(0, CONNECTION_ERROR)
  })

  if (!response.ok) throw await toApiError(response)

  const result = schema.safeParse(await readJson(response))
  if (!result.success) {
    console.error(`Unexpected response from ${method} ${path}`, result.error)
    throw new ApiError(response.status, UNEXPECTED_ERROR)
  }
  return result.data
}
