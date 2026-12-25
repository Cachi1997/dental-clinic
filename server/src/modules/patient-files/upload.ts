import type { RequestHandler } from 'express'
import multer from 'multer'
import { fileMessages, MAX_FILE_BYTES } from '@dental-clinic/shared'

const MAX_FIELD_BYTES = 10 * 1024

// JSON has no files, so these requests are multipart/form-data. The file stays
// in memory, because it goes to the database and not to the disk.
const readFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: 1,
    fields: 5,
    fieldSize: MAX_FIELD_BYTES,
  },
  // Browsers send the names in UTF-8, and the default breaks the accents.
  defParamCharset: 'utf8',
}).single('file')

// Leaves the file in req.file and the other fields in req.body.
export const uploadFile: RequestHandler = (req, res, next) => {
  void readFile(req, res, (error: unknown) => {
    if (!error) {
      next()
      return
    }
    // Nothing of ours runs in there: every error is about what was sent.
    const isTooBig =
      error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE'
    res
      .status(400)
      .json(
        isTooBig
          ? { errors: { file: fileMessages.tooBig } }
          : { message: 'No se pudo leer el archivo. Intentá de nuevo' },
      )
  })
}
