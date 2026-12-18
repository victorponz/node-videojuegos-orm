---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: juegos-y-generos
conToc: true
title : 2. Juegos y géneros (1:N)
date: 2026-12-14T14:00:00+01:00
---

Ahora la entidad principal: el **juego**. Cada juego pertenece (opcionalmente) a un **género**. Es una relación **1:N** exactamente igual que provincia y país en la agenda, así que esta fase sirve de repaso. Lo nuevo es el **buscador** del catálogo.

```
genero 1 ──── N juego
```

## 2.1 La entidad Juego

En `src/entities/Juego.js`, completa las columnas y la relación con el género:

```js
export const JuegoSchema = new EntitySchema({
  name: 'Juego',
  target: Juego,
  tableName: 'juego',
  columns: {
    id:          { type: 'integer', primary: true, generated: true },
    titulo:      { type: 'varchar', length: 150, unique: true },
    anio:        { type: 'integer', nullable: true },     // año de lanzamiento
    descripcion: { type: 'text', nullable: true },
    portada:     { type: 'varchar', nullable: true },     // nombre del fichero (fase 6)
  },
  relations: {
    genero: {
      type: 'many-to-one',
      target: 'Genero',
      inverseSide: 'juegos',
      joinColumn: { name: 'genero_id' },
      nullable: true,
      onDelete: 'RESTRICT', // no se puede borrar un género con juegos
    },
  },
});
```

> ¿Por qué `anio` y no `año`? Los nombres de columnas y propiedades con ñ o tildes funcionan, pero dan problemas tarde o temprano (en la terminal, en otras bases de datos, al escribir `juego.año`…). Mejor evitarlos.

Recuerda: el lado **many-to-one** es el **propietario** de la relación. Es el que crea la columna `genero_id` en la tabla `juego`.

Ahora el lado inverso. En `src/entities/Genero.js`, descomenta la relación:

```js
  relations: {
    juegos: { type: 'one-to-many', target: 'Juego', inverseSide: 'genero' },
  },
```

Cuando el servidor se reinicie, la tabla `juego` tendrá esta forma:

```sql
CREATE TABLE "juego" (
  "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  "titulo" varchar(150) NOT NULL,
  "anio" integer, "descripcion" text, "portada" varchar,
  "genero_id" integer,
  CONSTRAINT "UQ_..." UNIQUE ("titulo"),
  CONSTRAINT "FK_..." FOREIGN KEY ("genero_id") REFERENCES "genero" ("id") ON DELETE RESTRICT
)
```

## 2.2 Completar los géneros

Ahora que existe la relación, ya podemos terminar el ejemplo resuelto. En `generos.service.js`:

**El número de juegos de cada género.** Como `numProvincias` en la agenda, con un `QueryBuilder`:

```js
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
```

¿Por qué `LEFT JOIN` y no `INNER JOIN`? Porque con `INNER JOIN` los géneros **sin** juegos desaparecerían del listado. Con `LEFT JOIN` aparecen con `numJuegos = 0`.

**Cargar los juegos del género**, si se piden:

```js
export async function findOne(id, { withJuegos = false } = {}) {
  const genero = await repo().findOne({ where: { id }, relations: { juegos: withJuegos } });
  if (!genero) throw new HttpError(404, `No existe el género ${id}`);
  return genero;
}
```

**No dejar borrar un género con juegos** (409):

```js
export async function remove(id) {
  const genero = await findOne(id);
  const count = await AppDataSource.getRepository(Juego).countBy({ genero: { id } });
  if (count > 0) throw new HttpError(409, `No se puede borrar: el género tiene ${count} juego(s)`);
  await repo().remove(genero);
}
```

No olvides importar `Juego` arriba del fichero.

> La base de datos **ya** impediría el borrado gracias a `onDelete: 'RESTRICT'`. Entonces, ¿por qué lo comprobamos también en el servicio? Porque así damos un mensaje claro ("el género tiene 3 juegos") en lugar de un error 500 con un mensaje de SQLite.

## 2.3 El servicio de juegos

Abre `src/juegos/juegos.service.js`. Vamos función por función.

### Convertir `generoId` en un `Genero`

Desde el formulario nos llega `generoId: 3`, pero a TypeORM hay que darle la **entidad** para que sepa qué poner en `genero_id`. Es lo mismo que `findProvincia` en la agenda:

```js
async function findGenero(generoId) {
  if (generoId === null) return null;
  const genero = await AppDataSource.getRepository(Genero).findOneBy({ id: generoId });
  if (!genero) throw new HttpError(400, `No existe el género ${generoId}`);
  return genero;
}
```

¿Por qué **400** y no 404? Porque lo que no existe no es el recurso de la URL (el juego), sino un dato que ha enviado el cliente. El error es de la petición.

### Crear, leer, actualizar

```js
export async function findOne(id) {
  const juego = await repo().findOne({ where: { id }, relations: { genero: true } });
  if (!juego) throw new HttpError(404, `No existe el juego ${id}`);
  return juego;
}

export async function create({ titulo, anio = null, descripcion = null, generoId = null }) {
  const juego = new Juego(titulo);
  juego.anio = anio;
  juego.descripcion = descripcion;
  juego.genero = await findGenero(generoId);
  return save(juego);
}

export async function update(id, { generoId, plataformaIds, ...data }) {
  const juego = await findOne(id);
  Object.assign(juego, data);
  if (generoId !== undefined) juego.genero = await findGenero(generoId);
  return save(juego);
}
```

Fíjate en el `if (generoId !== undefined)` de `update`. En un `PATCH` de la API, si el cliente no envía `generoId`, no queremos quitarle el género al juego: `undefined` significa "no lo toques" y `null` significa "déjalo sin género".

### El catálogo con buscador

El listado admite tres filtros por la URL: `/juegos?q=hollow&genero=9&plataforma=1`. El de plataforma lo dejamos para la fase 3.

Con `find()` sería incómodo construir un `WHERE` que cambia según los filtros, así que usamos un `QueryBuilder` y vamos añadiendo condiciones:

```js
export async function findAll({ q, generoId, plataformaId } = {}) {
  const qb = repo()
    .createQueryBuilder('j')
    .leftJoinAndSelect('j.genero', 'g')
    .orderBy('j.titulo', 'ASC');
  if (q) qb.andWhere('j.titulo LIKE :q', { q: `%${q}%` });
  if (generoId) qb.andWhere('g.id = :generoId', { generoId });

  const juegos = await qb.getMany();
  const stats = await estadisticas(juegos.map((j) => j.id));
  return juegos.map((j) => Object.assign(j, stats.get(j.id) ?? SIN_ESTADISTICAS));
}
```

Varias cosas importantes:

* `leftJoinAndSelect` hace el `JOIN` **y además** rellena `juego.genero`. Con `leftJoin` a secas, el `JOIN` se haría pero `juego.genero` quedaría vacío.
* `getMany()` devuelve **entidades** (objetos `Juego` con su `genero` dentro). `getRawMany()`, que usamos en `generos.findAll`, devuelve **filas planas**. Usa `getMany` cuando quieras entidades y `getRawMany` cuando calcules cosas como `COUNT`.
* `:q` es un **parámetro**. Nunca escribas `` `j.titulo LIKE '%${q}%'` ``: eso es **inyección SQL**. Prueba a buscar `' OR 1=1 --` cuando lo tengas hecho y comprueba que no pasa nada raro.
* `%texto%` en `LIKE` significa "que contenga *texto* en cualquier posición". En SQLite, `LIKE` no distingue mayúsculas de minúsculas (para letras sin tilde).
* Las estadísticas (nota media y jugadores) llegan en la fase 5. Por ahora `estadisticas()` devuelve un `Map` vacío y todos los juegos tienen `SIN_ESTADISTICAS`.

### El formulario de búsqueda

Mira `views/juegos/index.ejs`. El formulario usa `method="get"`:

```html
<form action="/juegos" method="get" class="filtros">
  <input type="search" name="q" value="<%= filtros.q %>" placeholder="Buscar por título…">
  <select name="genero"> ... </select>
  <button type="submit" class="btn">Filtrar</button>
</form>
```

Con `GET`, el navegador pone los campos en la URL (`/juegos?q=zelda&genero=2`). Ventajas: se puede copiar el enlace, añadirlo a favoritos y usar el botón "atrás". Regla práctica: **GET para consultar, POST para modificar**.

El router lee esos parámetros con `parseFiltros` (en `juegos.validation.js`), que ignora los valores incorrectos en lugar de dar error: un filtro mal escrito no merece una página de error.

## 2.4 Comprueba

1. Crea varios géneros y juegos desde el navegador (botón **+ Nuevo juego** del catálogo).
2. Busca por parte del título y filtra por género.
3. Intenta borrar un género que tenga juegos: debe salir el aviso.
4. Mira los números de la columna "Juegos" en **Géneros** y pulsa en uno: te lleva al catálogo filtrado.
5. Crea un juego con año 1800: el formulario debe mostrar el error y **conservar** lo que habías escrito.

## 2.5 Preguntas

1. Busca en `juegos.web.js` la ruta `GET /new`. ¿Por qué tiene que estar escrita **antes** que `GET /:id`?
2. En `findAll`, ¿qué pasaría si usaras `innerJoinAndSelect('j.genero', 'g')` en lugar de `leftJoinAndSelect`? Pruébalo con un juego sin género.
