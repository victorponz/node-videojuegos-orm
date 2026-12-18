import { HttpError } from '../errors.js';
import { checkBody, defined, idList, optionalInt, optionalString, requiredString } from '../validation.js';

const ALLOWED = ['titulo', 'anio', 'descripcion', 'generoId', 'plataformaIds'];
const ANIO_MIN = 1950;
const ANIO_MAX = new Date().getFullYear() + 2; // se admiten juegos anunciados

// partial = true para PATCH (todos los campos opcionales)
export function validateJuego(body, { partial = false } = {}) {
  const errors = [];
  checkBody(body, ALLOWED, errors);

  const data = {};
  if (!partial || body.titulo !== undefined) data.titulo = requiredString(body.titulo, 'Título', errors, { max: 150 });
  Object.assign(data, {
    anio:          optionalInt(body.anio, 'Año', errors, { min: ANIO_MIN, max: ANIO_MAX }),
    descripcion:   optionalString(body.descripcion, 'Descripción', errors, { max: 2000 }),
    generoId:      optionalInt(body.generoId, 'Género', errors),
    plataformaIds: idList(body.plataformaIds, 'Plataformas', errors),
  });

  if (errors.length) throw new HttpError(400, errors);
  return defined(data);
}

// Filtros del listado (?q=zelda&genero=2&plataforma=5). Son opcionales y, si
// llegan mal, simplemente se ignoran: no merece la pena mostrar un error.
export function parseFiltros(query) {
  const id = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined);
  return {
    q: typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '',
    generoId: id(query.genero),
    plataformaId: id(query.plataforma),
  };
}
