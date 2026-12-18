import { HttpError } from '../errors.js';
import { checkBody, defined, requiredString } from '../validation.js';

// partial = true para PATCH (todos los campos opcionales)
export function validatePlataforma(body, { partial = false } = {}) {
  const errors = [];
  checkBody(body, ['nombre'], errors);

  const data = {};
  if (!partial || body.nombre !== undefined) data.nombre = requiredString(body.nombre, 'Nombre', errors, { max: 50 });

  if (errors.length) throw new HttpError(400, errors);
  return defined(data);
}
