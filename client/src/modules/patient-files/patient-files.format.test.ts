import { expect, it } from 'vitest'
import { fileMessages, MAX_FILE_BYTES } from '@dental-clinic/shared'
import { fileProblem, formatSize } from './patient-files.format'

it.each([
  [10, '1 KB'],
  [348_160, '340 KB'],
  [2_411_725, '2,3 MB'],
  [MAX_FILE_BYTES, '15 MB'],
])('formats %i bytes', (bytes, text) => {
  expect(formatSize(bytes)).toBe(text)
})

it.each([
  ['image/jpeg', 1, null],
  ['application/pdf', MAX_FILE_BYTES, null],
  ['image/png', MAX_FILE_BYTES + 1, fileMessages.tooBig],
  ['image/png', 0, fileMessages.empty],
  // Windows does not know the type of the photos of an iPhone.
  ['', 1, fileMessages.wrongType],
  ['image/svg+xml', 1, fileMessages.wrongType],
])('checks a file of type "%s" and %i bytes', (type, size, problem) => {
  expect(fileProblem({ type, size })).toBe(problem)
})
