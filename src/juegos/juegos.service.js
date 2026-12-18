import { IsNull, Not } from 'typeorm';
import { AppDataSource, isUniqueViolation } from '../data-source.js';
import { Entrada } from '../entities/Entrada.js';
import { Genero } from '../entities/Genero.js';
import { Juego } from '../entities/Juego.js';
import { HttpError } from '../errors.js';
import * as plataformas from '../plataformas/plataformas.service.js';
import { borrarPortada } from './juegos.upload.js';

const repo = () => AppDataSource.getRepository(Juego);

async function save(juego) {
  try {
    return await repo().save(juego);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'Ya existe un juego con ese título');
    throw e;
  }
}

// Convierte generoId en la entidad Genero (o null)
async function findGenero(generoId) {
  if (generoId === null) return null;
  const genero = await AppDataSource.getRepository(Genero).findOneBy({ id: generoId });
  if (!genero) throw new HttpError(400, `No existe el género ${generoId}`);
  return genero;
}

// Estadísticas de cada juego, calculadas con las bibliotecas de TODOS los usuarios:
//   SELECT j.id, ROUND(AVG(e.nota), 1) AS notaMedia, COUNT(e.id) AS numJugadores
//   FROM biblioteca e INNER JOIN juego j ON j.id = e.juego_id
//   WHERE j.id IN (...) GROUP BY j.id
// Ojo: AVG ignora los NULL, así que las entradas sin nota no bajan la media.
async function estadisticas(ids) {
  if (ids.length === 0) return new Map();
  const rows = await AppDataSource.getRepository(Entrada)
    .createQueryBuilder('e')
    .innerJoin('e.juego', 'j')
    .select('j.id', 'id')
    .addSelect('ROUND(AVG(e.nota), 1)', 'notaMedia')
    .addSelect('COUNT(e.id)', 'numJugadores')
    .where('j.id IN (:...ids)', { ids })
    .groupBy('j.id')
    .getRawMany();
  return new Map(rows.map((r) => [r.id, {
    notaMedia: r.notaMedia === null ? null : Number(r.notaMedia),
    numJugadores: Number(r.numJugadores),
  }]));
}

const SIN_ESTADISTICAS = { notaMedia: null, numJugadores: 0 };

// Catálogo con filtros opcionales. Usamos QueryBuilder porque el filtro por
// plataforma es especial: si hiciéramos WHERE p.id = 5 sobre el mismo JOIN que
// carga las plataformas, cada juego vendría solo con la plataforma 5. Por eso
// hacemos dos JOIN: uno para FILTRAR (pf) y otro para CARGAR todas (p).
export async function findAll({ q, generoId, plataformaId } = {}) {
  const qb = repo()
    .createQueryBuilder('j')
    .leftJoinAndSelect('j.genero', 'g')
    .leftJoinAndSelect('j.plataformas', 'p')
    .orderBy('j.titulo', 'ASC')
    .addOrderBy('p.nombre', 'ASC');
  if (q) qb.andWhere('j.titulo LIKE :q', { q: `%${q}%` });
  if (generoId) qb.andWhere('g.id = :generoId', { generoId });
  if (plataformaId) qb.innerJoin('j.plataformas', 'pf', 'pf.id = :plataformaId', { plataformaId });

  const juegos = await qb.getMany();
  const stats = await estadisticas(juegos.map((j) => j.id));
  return juegos.map((j) => Object.assign(j, stats.get(j.id) ?? SIN_ESTADISTICAS));
}

export async function findOne(id) {
  const juego = await repo().findOne({
    where: { id },
    relations: { genero: true, plataformas: true },
    order: { plataformas: { nombre: 'ASC' } },
  });
  if (!juego) throw new HttpError(404, `No existe el juego ${id}`);
  return juego;
}

// Ficha completa: el juego, sus estadísticas y las reseñas de los usuarios.
// De cada autor solo devolvemos el nombre: su email no es asunto de nadie.
export async function detalle(id) {
  const juego = await findOne(id);
  const stats = (await estadisticas([id])).get(id) ?? SIN_ESTADISTICAS;
  const entradas = await AppDataSource.getRepository(Entrada).find({
    where: { juego: { id }, resena: Not(IsNull()) },
    relations: { user: true },
    order: { updatedAt: 'DESC' },
  });
  const resenas = entradas.map((e) => ({
    autor: e.user.name, estado: e.estado, nota: e.nota, horas: e.horas, resena: e.resena, fecha: e.updatedAt,
  }));
  return Object.assign(juego, stats, { resenas });
}

export async function create({ titulo, anio = null, descripcion = null, generoId = null, plataformaIds = [] }) {
  const juego = new Juego(titulo);
  juego.anio = anio;
  juego.descripcion = descripcion;
  juego.genero = await findGenero(generoId);
  // Para guardar una N:M basta con asignar un array de entidades:
  // TypeORM inserta las filas de juego_plataforma
  juego.plataformas = await plataformas.findByIds(plataformaIds);
  return save(juego);
}

export async function update(id, { generoId, plataformaIds, ...data }) {
  const juego = await findOne(id); // carga las plataformas actuales para que TypeORM sepa qué cambia
  Object.assign(juego, data);
  if (generoId !== undefined) juego.genero = await findGenero(generoId);
  // Al guardar, TypeORM compara el array nuevo con el que había y
  // hace los INSERT y DELETE necesarios en juego_plataforma
  if (plataformaIds !== undefined) juego.plataformas = await plataformas.findByIds(plataformaIds);
  return save(juego);
}

export async function remove(id) {
  const juego = await findOne(id);
  await repo().remove(juego); // las entradas de biblioteca se borran por ON DELETE CASCADE
  await borrarPortada(juego.portada);
}

// Guarda el nombre del fichero subido y borra la portada anterior
export async function setPortada(id, fichero) {
  const juego = await findOne(id);
  const anterior = juego.portada;
  juego.portada = fichero;
  await repo().save(juego);
  await borrarPortada(anterior);
  return juego;
}
