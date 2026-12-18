import { In } from 'typeorm';
import { AppDataSource, isUniqueViolation } from '../data-source.js';
import { Plataforma } from '../entities/Plataforma.js';
import { HttpError } from '../errors.js';

const repo = () => AppDataSource.getRepository(Plataforma);

async function save(plataforma) {
  try {
    return await repo().save(plataforma);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'Ya existe una plataforma con ese nombre');
    throw e;
  }
}

// Cada plataforma con su número de juegos. Al ser N:M, el JOIN pasa por la tabla
// intermedia; TypeORM la añade él solo:
//   SELECT p.id, p.nombre, COUNT(j.id) AS numJuegos
//   FROM plataforma p
//   LEFT JOIN juego_plataforma jp ON jp.plataforma_id = p.id
//   LEFT JOIN juego j             ON j.id = jp.juego_id
//   GROUP BY p.id ORDER BY p.nombre
export async function findAll() {
  const rows = await repo()
    .createQueryBuilder('p')
    .leftJoin('p.juegos', 'j')
    .select('p.id', 'id')
    .addSelect('p.nombre', 'nombre')
    .addSelect('COUNT(j.id)', 'numJuegos')
    .groupBy('p.id')
    .orderBy('p.nombre', 'ASC')
    .getRawMany();
  return rows.map((r) => ({ ...r, numJuegos: Number(r.numJuegos) }));
}

export async function findOne(id, { withJuegos = false } = {}) {
  const plataforma = await repo().findOne({ where: { id }, relations: { juegos: withJuegos } });
  if (!plataforma) throw new HttpError(404, `No existe la plataforma ${id}`);
  return plataforma;
}

// Convierte una lista de ids en entidades Plataforma: WHERE id IN (1, 2, 3).
// Si falta alguna, es un error del cliente (400).
export async function findByIds(ids) {
  if (ids.length === 0) return [];
  const plataformas = await repo().findBy({ id: In(ids) });
  if (plataformas.length !== ids.length) {
    const encontrados = plataformas.map((p) => p.id);
    const faltan = ids.filter((id) => !encontrados.includes(id));
    throw new HttpError(400, `No existen las plataformas: ${faltan.join(', ')}`);
  }
  return plataformas;
}

export function create({ nombre }) {
  return save(new Plataforma(nombre));
}

export async function update(id, data) {
  const plataforma = await findOne(id);
  Object.assign(plataforma, data);
  return save(plataforma);
}

// A diferencia de los géneros, sí dejamos borrar una plataforma con juegos:
// TypeORM borra sus filas de juego_plataforma (ON DELETE CASCADE en la tabla
// intermedia), pero los juegos siguen existiendo.
export async function remove(id) {
  const plataforma = await findOne(id);
  await repo().remove(plataforma);
}
