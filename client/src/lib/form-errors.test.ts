import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { showApiError } from './form-errors'

const show = (error: unknown) => {
  const setError = vi.fn()
  showApiError<{ name: string; phone: string }>(error, setError, 'name')
  return setError.mock.calls
}

describe('showApiError', () => {
  it('shows a 409 on the unique field', () => {
    expect(show(new ApiError(409, 'Ya existe'))).toEqual([
      ['name', { message: 'Ya existe' }, { shouldFocus: true }],
    ])
  })

  it('shows each field error and focuses the first one', () => {
    const error = new ApiError(400, '', { name: 'Falta', phone: 'Mal' })

    expect(show(error)).toEqual([
      ['name', { message: 'Falta' }, { shouldFocus: true }],
      ['phone', { message: 'Mal' }, { shouldFocus: false }],
    ])
  })

  it('shows any other failure as a general error', () => {
    expect(show(new ApiError(0, 'Sin conexión'))).toEqual([
      ['root', { message: 'Sin conexión' }],
    ])
  })

  it('shows a 409 as a general error without a unique field', () => {
    const setError = vi.fn()
    showApiError<{ name: string }>(new ApiError(409, 'Ya cambió'), setError)

    expect(setError.mock.calls).toEqual([['root', { message: 'Ya cambió' }]])
  })

  it('does not hide an error in the code', () => {
    expect(() => show(new TypeError('bug'))).toThrow('bug')
  })
})
