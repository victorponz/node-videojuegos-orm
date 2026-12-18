import { ESTADOS } from '../entities/Entrada.js';
import { HttpError } from '../errors.js';
import { checkBody, defined, optionalInt, optionalString } from '../validation.js';

const CAMPOS = ['estado', 'nota', 'horas', 'resena'];

// create = true: al añadir un juego hace falta juegoId; el resto es opcional.
// partial = true: para PATCH (todos los campos opcionales).
export function validateEntrada(body, { create = false, partial = false } = {}) {
  const errors = [];
  checkBody(body, create ? ['juegoId', ...CAMPOS] : CAMPOS, errors);

  const data = {
    nota:   optionalInt(body.nota, 'Nota', errors, { min: 1, max: 10 }),
    horas:  optionalInt(body.horas, 'Horas', errors, { min: 0, max: 100000 }),
    resena: optionalString(body.resena, 'Reseña', errors, { max: 2000 }),
  };
  if (data.horas === null) data.horas = 0; // horas vacío = 0 horas

  if (create) {
    if (body.juegoId === undefined || body.juegoId === null || body.juegoId === '') errors.push('Juego: es obligatorio');
    else data.juegoId = optionalInt(body.juegoId, 'Juego', errors);
  }

  // estado: obligatorio al editar con el formulario completo; opcional al crear (por defecto "pendiente") y en PATCH
  if (body.estado !== undefined || (!create && !partial)) {
    if (!ESTADOS.includes(body.estado)) errors.push(`Estado: debe ser uno de ${ESTADOS.join(', ')}`);
    else data.estado = body.estado;
  }

  if (errors.length) throw new HttpError(400, errors);
  return defined(data);
}
