import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '../errors.js';

// Las portadas se guardan en src/public/uploads, que Express sirve como estáticos:
// el fichero juego-3-1712345678.jpg se ve en http://localhost:3000/uploads/juego-3-1712345678.jpg
export const UPLOADS_DIR = path.join(import.meta.dirname, '..', 'public', 'uploads');

// Tipos de imagen permitidos y la extensión que les ponemos.
// Nunca usamos el nombre original del fichero: podría traer "../" o una extensión peligrosa.
const TIPOS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const MAX_MB = 2;

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `juego-${req.params.id}-${Date.now()}${TIPOS[file.mimetype]}`),
  }),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (TIPOS[file.mimetype]) return cb(null, true);
    cb(new HttpError(400, 'La portada debe ser una imagen JPG, PNG, WEBP o GIF'));
  },
}).single('portada'); // nombre del campo <input type="file" name="portada">

// Middleware: procesa el formulario multipart y deja el fichero en req.file.
// Traducimos los errores de multer a HttpError 400 para que los trate el errorHandler.
export function uploadPortada(req, res, next) {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? `La imagen no puede superar los ${MAX_MB} MB` : err.message;
      return next(new HttpError(400, msg));
    }
    next(err);
  });
}

// Borra una portada del disco (si no existe, no pasa nada)
export async function borrarPortada(nombre) {
  if (!nombre) return;
  await fs.rm(path.join(UPLOADS_DIR, path.basename(nombre)), { force: true });
}
