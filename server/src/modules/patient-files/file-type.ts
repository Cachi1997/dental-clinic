import type { FileType } from '@dental-clinic/shared'

const signatures: [type: FileType, start: Buffer][] = [
  ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff])],
  ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
  ['application/pdf', Buffer.from('%PDF-')],
]

// The type by how the content starts. The name and the type that the browser
// sends can say anything: a web page named foto.jpg would run its code.
export const detectFileType = (content: Buffer): FileType | null =>
  signatures.find(([, start]) =>
    content.subarray(0, start.length).equals(start),
  )?.[0] ?? null
