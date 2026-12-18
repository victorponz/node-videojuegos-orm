import { AppDataSource } from '../data-source.js';
import { Juego } from '../entities/Juego.js';

const TOP = 10;

// Parte común de los tres rankings: juegos que están en alguna biblioteca,
// agrupados por juego. Cada ranking añade su agregado, su HAVING y su orden.
//   SELECT j.id, j.titulo, j.portada, <agregado> AS valor
//   FROM juego j INNER JOIN biblioteca e ON e.juego_id = j.id
//   GROUP BY j.id HAVING ... ORDER BY valor DESC LIMIT 10
function base() {
  return AppDataSource.getRepository(Juego)
    .createQueryBuilder('j')
    .innerJoin('j.entradas', 'e')
    .select('j.id', 'id')
    .addSelect('j.titulo', 'titulo')
    .addSelect('j.portada', 'portada')
    .groupBy('j.id')
    .limit(TOP);
}

// getRawMany devuelve los agregados como texto o número según el driver: los normalizamos
const numeros = (rows) => rows.map((r) => ({ ...r, valor: Number(r.valor), ...(r.votos !== undefined && { votos: Number(r.votos) }) }));

// Mejor nota media. Solo cuentan los juegos con al menos `minVotos` notas:
// si no, un juego con un único 10 ganaría siempre.
export async function mejorValorados({ minVotos = 2 } = {}) {
  return numeros(await base()
    .addSelect('ROUND(AVG(e.nota), 1)', 'valor')
    .addSelect('COUNT(e.nota)', 'votos') // COUNT(columna) no cuenta los NULL
    .having('COUNT(e.nota) >= :minVotos', { minVotos })
    .orderBy('valor', 'DESC')
    .addOrderBy('votos', 'DESC')
    .getRawMany());
}

// Más horas jugadas entre todos los usuarios
export async function masJugados() {
  return numeros(await base()
    .addSelect('SUM(e.horas)', 'valor')
    .having('SUM(e.horas) > 0')
    .orderBy('valor', 'DESC')
    .getRawMany());
}

// En más bibliotecas
export async function masPopulares() {
  return numeros(await base()
    .addSelect('COUNT(e.id)', 'valor')
    .orderBy('valor', 'DESC')
    .addOrderBy('j.titulo', 'ASC')
    .getRawMany());
}
