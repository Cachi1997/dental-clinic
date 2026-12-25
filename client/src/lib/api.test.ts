import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { ApiError, request } from './api'
import { shouldRetry } from './query-client'

const UNEXPECTED_ERROR = 'Ocurrió un error inesperado. Intentá de nuevo.'

const itemSchema = z.object({ id: z.number() })

const mockFetch = (response: Response | Error) => {
  const fetchMock = vi.fn<typeof fetch>()
  if (response instanceof Error) fetchMock.mockRejectedValue(response)
  else fetchMock.mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const catchError = async (promise: Promise<unknown>) => {
  const error: unknown = await promise.catch((reason: unknown) => reason)
  if (!(error instanceof ApiError)) throw new Error('Expected an ApiError')
  return error
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('request', () => {
  it('returns the parsed response', async () => {
    const fetchMock = mockFetch(Response.json({ id: 1 }))

    expect(await request('/items/1', itemSchema)).toEqual({ id: 1 })
    expect(fetchMock).toHaveBeenCalledWith('/api/items/1', {
      method: 'GET',
      headers: undefined,
      body: undefined,
    })
  })

  it('sends the body as JSON', async () => {
    const fetchMock = mockFetch(Response.json({ id: 1 }, { status: 201 }))

    await request('/items', itemSchema, {
      method: 'POST',
      body: { name: 'Ana' },
    })

    expect(fetchMock).toHaveBeenCalledWith('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name":"Ana"}',
    })
  })

  it('sends a form as it is', async () => {
    const fetchMock = mockFetch(Response.json({ id: 1 }, { status: 201 }))
    const body = new FormData()

    await request('/items', itemSchema, { method: 'POST', body })

    expect(fetchMock).toHaveBeenCalledWith('/api/items', {
      method: 'POST',
      headers: undefined,
      body,
    })
  })

  it('keeps the message of a 404 or a 409', async () => {
    mockFetch(
      Response.json({ message: 'Paciente no encontrado' }, { status: 404 }),
    )

    const error = await catchError(request('/items/9', itemSchema))

    expect(error.status).toBe(404)
    expect(error.message).toBe('Paciente no encontrado')
    expect(error.fieldErrors).toEqual({})
  })

  it('exposes the field errors of a 400', async () => {
    const errors = { email: 'El email no es válido' }
    mockFetch(Response.json({ errors }, { status: 400 }))

    const error = await catchError(request('/items', itemSchema))

    expect(error.message).toBe('Revisá los datos ingresados')
    expect(error.fieldErrors).toEqual(errors)
  })

  it('hides the message of a server error', async () => {
    mockFetch(
      Response.json({ message: 'Internal server error' }, { status: 500 }),
    )

    const error = await catchError(request('/items', itemSchema))

    expect(error.status).toBe(500)
    expect(error.message).toBe(UNEXPECTED_ERROR)
  })

  it('handles an error whose body is not JSON', async () => {
    mockFetch(new Response('<html></html>', { status: 413 }))

    const error = await catchError(request('/items', itemSchema))

    expect(error.status).toBe(413)
    expect(error.message).toBe(UNEXPECTED_ERROR)
  })

  it('reports a connection error when there is no response', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    const error = await catchError(request('/items', itemSchema))

    expect(error.status).toBe(0)
    expect(error.message).toBe('No se pudo conectar con el servidor')
  })

  it('rejects a response with another shape', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockFetch(Response.json({ id: 'one' }))

    const error = await catchError(request('/items/1', itemSchema))

    expect(error.message).toBe(UNEXPECTED_ERROR)
    expect(log).toHaveBeenCalledOnce()
  })
})

describe('shouldRetry', () => {
  it.each([0, 500, 502, 503])('retries a status %i up to twice', (status) => {
    const error = new ApiError(status, '')

    expect(shouldRetry(0, error)).toBe(true)
    expect(shouldRetry(1, error)).toBe(true)
    expect(shouldRetry(2, error)).toBe(false)
  })

  it.each([200, 400, 404, 409])('does not retry a status %i', (status) => {
    expect(shouldRetry(0, new ApiError(status, ''))).toBe(false)
  })
})
