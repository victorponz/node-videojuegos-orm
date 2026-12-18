import { AppDataSource, isUniqueViolation } from '../data-source.js';
import { Entrada, ESTADOS } from '../entities/Entrada.js';
import { Juego } from '../entities/Juego.js';
import { HttpError } from '../errors.js';

const repo = () => AppDataSource.getRepository(Entrada);

// IMPORTANTE: todas las funciones reciben el userId y filtran por él.
// Así un usuario nunca puede ver ni tocar la biblioteca de otro, aunque
// cambie el id de la URL (/biblioteca/7/edit).

export function findAll(userId, { estado } = {}) {
  return repo().find({
    where: { user: { id: userId }, ...(estado && { estado }) },
    relations: { juego: { genero: true } }, // relaciones anidadas: entrada -> juego -> género
    order: { updatedAt: 'DESC' },
  });
}

// Resumen de mi biblioteca con un GROUP BY por estado:
//   SELECT e.estado, COUNT(*) AS total, SUM(e.horas) AS horas
//   FROM biblioteca e INNER JOIN user u ON u.id = e.user_id
//   WHERE u.id = :userId GROUP BY e.estado
export async function resumen(userId) {
  const rows = await repo()
    .createQueryBuilder('e')
    .innerJoin('e.user', 'u')
    .select('e.estado', 'estado')
    .addSelect('COUNT(*)', 'total')
    .addSelect('SUM(e.horas)', 'horas')
    .where('u.id = :userId', { userId })
    .groupBy('e.estado')
    .getRawMany();

  const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, 0]));
  let total = 0;
  let horas = 0;
  for (const r of rows) {
    porEstado[r.estado] = Number(r.total);
    total += Number(r.total);
    horas += Number(r.horas);
  }
  return { total, horas, porEstado };
}

export async function findOne(userId, id) {
  const entrada = await repo().findOne({
    where: { id, user: { id: userId } },
    relations: { juego: true },
  });
  // Si la entrada es de otro usuario respondemos igual que si no existiera:
  // no damos pistas de qué ids existen
  if (!entrada) throw new HttpError(404, `No existe la entrada ${id} en tu biblioteca`);
  return entrada;
}

// ¿Tengo este juego en mi biblioteca? Devuelve la entrada o null
export function findByJuego(userId, juegoId) {
  return repo().findOne({ where: { user: { id: userId }, juego: { id: juegoId } } });
}

export async function add(userId, { juegoId, ...data }) {
  const juego = await AppDataSource.getRepository(Juego).findOneBy({ id: juegoId });
  if (!juego) throw new HttpError(400, `No existe el juego ${juegoId}`);

  // Para la relación con el usuario basta un objeto con su id: no hace falta cargarlo
  const entrada = new Entrada({ id: userId }, juego);
  Object.assign(entrada, data);
  try {
    return await repo().save(entrada);
  } catch (e) {
    // La restricción UNIQUE (user, juego) impide tener el mismo juego dos veces
    if (isUniqueViolation(e)) throw new HttpError(409, 'Ese juego ya está en tu biblioteca');
    throw e;
  }
}

export async function update(userId, id, data) {
  const entrada = await findOne(userId, id);
  Object.assign(entrada, data);
  return repo().save(entrada);
}

export async function remove(userId, id) {
  const entrada = await findOne(userId, id);
  await repo().remove(entrada);
}
