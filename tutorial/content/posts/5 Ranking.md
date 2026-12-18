---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: estadisticas-y-ranking
conToc: true
title : 5. Estadísticas y ranking
date: 2026-12-14T11:00:00+01:00
---

Cada usuario puntúa sus juegos. Si juntamos los datos de **todos** los usuarios podemos calcular la nota media de cada juego, cuánta gente lo tiene y qué juegos son los más jugados. Para eso usaremos las **funciones de agregado** de SQL.

## 5.1 Repaso de agregados

| Función | Calcula | Ojo con los `NULL` |
|---|---|---|
| `COUNT(*)` | Número de filas | Cuenta todas |
| `COUNT(columna)` | Número de filas donde la columna **no** es `NULL` | Los ignora |
| `SUM(columna)` | Suma | Los ignora |
| `AVG(columna)` | Media | Los ignora |
| `MAX` / `MIN` | Máximo / mínimo | Los ignora |

Que `AVG` ignore los `NULL` nos viene muy bien: si Ana ha puntuado Hollow Knight con un 10 y Leo lo tiene pero todavía no le ha puesto nota (`NULL`), la media es 10, no 5.

Y la diferencia entre `WHERE` y `HAVING`:

* `WHERE` filtra **filas**, antes de agrupar.
* `HAVING` filtra **grupos**, después de agrupar. Por eso puede usar agregados: `HAVING COUNT(e.nota) >= 2`.

## 5.2 Nota media y jugadores de cada juego

En `juegos.service.js`, la función `estadisticas` recibe una lista de ids de juegos y devuelve un `Map` con sus números:

```js
//   SELECT j.id, ROUND(AVG(e.nota), 1) AS notaMedia, COUNT(e.id) AS numJugadores
//   FROM biblioteca e INNER JOIN juego j ON j.id = e.juego_id
//   WHERE j.id IN (...) GROUP BY j.id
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
```

Detalles:

* `:...ids` (con tres puntos) le dice a TypeORM que `ids` es un array y que lo expanda: `IN (1, 2, 3)`.
* Un **`Map`** es como un objeto, pero pensado para buscar por clave: `stats.get(3)` devuelve los números del juego 3, o `undefined` si nadie lo tiene. Por eso en `findAll` usamos `stats.get(j.id) ?? SIN_ESTADISTICAS`.
* `getRawMany()` puede devolver los agregados como texto según el driver de la base de datos. Por eso los pasamos por `Number()`.

### ¿Por qué una consulta aparte y no un JOIN más en `findAll`?

Podríamos añadir `leftJoin('j.entradas', 'e')` y `AVG(e.nota)` a la consulta del catálogo, pero ya estamos haciendo `JOIN` con las plataformas. Al mezclarlos, cada entrada se repetiría una vez por plataforma y los `COUNT` saldrían multiplicados. Pruébalo si tienes curiosidad.

Dos consultas sencillas (juegos + estadísticas) son más fáciles de entender que una enorme, y siguen siendo solo **dos** consultas, tengas 10 juegos o 1000.

> Lo que **no** hay que hacer es una consulta de estadísticas **por cada juego** dentro de un bucle. Es el famoso problema **N+1**: con 100 juegos serían 101 consultas.

## 5.3 Las reseñas en la ficha del juego

En `detalle`, cargamos las entradas del juego que tienen reseña, con su autor:

```js
import { IsNull, Not } from 'typeorm';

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
```

* `Not(IsNull())` → `WHERE resena IS NOT NULL`.
* Fíjate en el `map`: de cada usuario devolvemos **solo el nombre**. Si devolviéramos `e.user` entero, `GET /api/juegos/1` enseñaría a cualquiera el **email** de todos los que han escrito una reseña. Antes de devolver datos de otras personas, pregúntate siempre qué necesita ver el cliente.

## 5.4 El ranking

En `ranking.service.js` tenemos tres rankings: mejor valorados, más jugados y más populares. Los tres comparten una parte, así que la sacamos a una función que devuelve un `QueryBuilder` **a medio construir**:

```js
const TOP = 10;

// Parte común de los tres rankings: juegos que están en alguna biblioteca,
// agrupados por juego. Cada ranking añade su agregado, su HAVING y su orden.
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
```

Cada ranking termina la consulta a su manera:

```js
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
```

Y la función auxiliar que convierte los agregados a número:

```js
const numeros = (rows) => rows.map((r) => ({ ...r, valor: Number(r.valor), ...(r.votos !== undefined && { votos: Number(r.votos) }) }));
```

Todas devuelven filas con la misma forma (`id`, `titulo`, `valor`…), así que la vista `ranking/index.ejs` puede pintar las tres con el mismo bucle.

> **¿Por qué el mínimo de votos?** Sin él, un juego con un único 10 estaría por encima de otro con cincuenta notas de media 9,8. Las webs de valoraciones reales usan fórmulas más elaboradas (busca "media bayesiana" si te interesa), pero la idea es la misma.

## 5.5 Comprueba

Con los datos del `seed`:

1. En el catálogo, Hollow Knight debe mostrar ⭐ 9 · 👥 2 (Ana le pone un 10 y Leo un 8).
2. Portal 2 está en la biblioteca de Ana pero sin nota: ⭐ — · 👥 1.
3. En el ranking, "Mejor valorados" solo muestra juegos con 2 notas o más.
4. Entra como Leo, ponle un 10 a Hollow Knight y comprueba que cambian la media y el ranking.
5. `curl -b cookies.txt http://localhost:3000/api/juegos/1`: en las reseñas no debe aparecer ningún email.

## 5.6 Preguntas

1. En `mejorValorados`, ¿qué pasa si cambias `COUNT(e.nota)` por `COUNT(e.id)` en el `having`? Piensa en Portal 2.
2. ¿Por qué `masJugados` necesita `HAVING SUM(e.horas) > 0` y `masPopulares` no necesita ningún `HAVING`?
3. ¿Podrías escribir el `having` de `masJugados` como un `where`? ¿Por qué?
