import { AppDataSource, isUniqueViolation } from '../data-source.js';
import { Genero } from '../entities/Genero.js';
import { Juego } from '../entities/Juego.js';
import { HttpError } from '../errors.js';

const repo = () => AppDataSource.getRepository(Genero);

async function save(genero) {
  try {
    return await repo().save(genero);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'Ya existe un género con ese nombre');
    throw e;
  }
}

// Cada género con su número de juegos (igual que países con numProvincias):
//   SELECT g.id, g.nombre, COUNT(j.id) AS numJuegos
//   FROM genero g LEFT JOIN juego j ON j.genero_id = g.id
//   GROUP BY g.id ORDER BY g.nombre
export async function findAll() {
  const rows = await repo()
    .createQueryBuilder('g')
    .leftJoin('g.juegos', 'j')
    .select('g.id', 'id')
    .addSelect('g.nombre', 'nombre')
    .addSelect('COUNT(j.id)', 'numJuegos')
    .groupBy('g.id')
    .orderBy('g.nombre', 'ASC')
    .getRawMany();
  return rows.map((r) => ({ ...r, numJuegos: Number(r.numJuegos) }));
}

export async function findOne(id, { withJuegos = false } = {}) {
  const genero = await repo().findOne({ where: { id }, relations: { juegos: withJuegos } });
  if (!genero) throw new HttpError(404, `No existe el género ${id}`);
  return genero;
}

export function create({ nombre }) {
  return save(new Genero(nombre));
}

export async function update(id, data) {
  const genero = await findOne(id);
  Object.assign(genero, data);
  return save(genero);
}

export async function remove(id) {
  const genero = await findOne(id);
  const count = await AppDataSource.getRepository(Juego).countBy({ genero: { id } });
  if (count > 0) throw new HttpError(409, `No se puede borrar: el género tiene ${count} juego(s)`);
  await repo().remove(genero);
}
