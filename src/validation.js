import { HttpError } from './errors.js';

// Funciones de validación comunes a todos los módulos.
// Cada una añade los errores a la lista `errors` en lugar de lanzar,
// para poder mostrar todos los errores del formulario a la vez.

export function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'El id debe ser un entero positivo');
  return id;
}

// El body debe ser un objeto y solo puede traer las propiedades permitidas ("whitelist")
export function checkBody(body, allowed, errors) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'El cuerpo de la petición debe ser un objeto JSON');
  }
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) errors.push(`La propiedad ${key} no está permitida`);
  }
}

// Texto obligatorio. Devuelve el texto sin espacios a los lados.
export function requiredString(value, field, errors, { max = 100 } = {}) {
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${field}: es obligatorio`);
  } else if (value.trim().length > max) {
    errors.push(`${field}: máximo ${max} caracteres`);
  } else {
    return value.trim();
  }
}

// Texto opcional: '' o null se guardan como null; undefined significa "no lo cambies".
export function optionalString(value, field, errors, { max = 2000 } = {}) {
  if (value === undefined) return undefined;
  if (value === null || (typeof value === 'string' && value.trim() === '')) return null;
  if (typeof value !== 'string') errors.push(`${field}: debe ser un texto`);
  else if (value.trim().length > max) errors.push(`${field}: máximo ${max} caracteres`);
  else return value.trim();
}

// Entero opcional dentro de [min, max]. Desde un formulario HTML llega como
// texto ("3") y desde la API como número (3): Number() sirve para los dos.
export function optionalInt(value, field, errors, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(`${field}: debe ser un número entero entre ${min} y ${max}`);
    return undefined;
  }
  return n;
}

// Lista de ids. Desde un formulario con checkboxes llega:
//   - nada (undefined) si no se marca ninguno,
//   - un texto ("3") si se marca uno,
//   - un array (["3", "5"]) si se marcan varios.
export function idList(value, field, errors) {
  if (value === undefined) return undefined;
  const list = Array.isArray(value) ? value : [value];
  const ids = list.map(Number);
  if (ids.some((n) => !Number.isInteger(n) || n < 1)) {
    errors.push(`${field}: debe ser una lista de ids`);
    return undefined;
  }
  return [...new Set(ids)]; // sin repetidos
}

// Solo copia al resultado las claves que no son undefined
export const defined = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
