---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: relacion-n-m
conToc: true
title : 3. Relación N:M (juegos y plataformas)
date: 2026-12-14T13:00:00+01:00
---

Un juego sale en varias plataformas (Hades está en PC, Switch, PS5 y Xbox) y una plataforma tiene muchos juegos. Es una relación **muchos a muchos**, o **N:M**.

```
juego N ──── M plataforma
```

## 3.1 ¿Dónde se guarda una relación N:M?

En una 1:N la clave ajena va en la tabla del lado "N" (`juego.genero_id`). Pero en una N:M, ¿dónde la ponemos?

* ¿En `juego`, una columna `plataforma_id`? No: un juego tiene **varias** plataformas.
* ¿En `plataforma`, una columna `juego_id`? Tampoco: una plataforma tiene **varios** juegos.

La solución es una **tabla intermedia** que solo guarda parejas:

```
juego                    juego_plataforma              plataforma
┌────┬──────────┐        ┌──────────┬───────────────┐   ┌────┬─────────────────┐
│ id │ titulo   │        │ juego_id │ plataforma_id │   │ id │ nombre          │
├────┼──────────┤        ├──────────┼───────────────┤   ├────┼─────────────────┤
│  1 │ Hades    │◄───────│    1     │       1       │──►│  1 │ PC              │
│  2 │ Portal 2 │        │    1     │       4       │   │  4 │ Nintendo Switch │
└────┴──────────┘        │    2     │       1       │   └────┴─────────────────┘
                         └──────────┴───────────────┘
```

Hades (1) está en PC (1) y en Switch (4); Portal 2 (2) solo en PC (1). La clave primaria de `juego_plataforma` es la pareja `(juego_id, plataforma_id)`, así que no se puede repetir.

La buena noticia: **TypeORM crea y gestiona esta tabla él solo**. Nosotros solo trabajaremos con `juego.plataformas`, un array de entidades `Plataforma`.

## 3.2 Las entidades

Igual que en una 1:N, uno de los dos lados es el **propietario**. En una N:M lo elegimos nosotros. Es el que lleva `joinTable`, que describe la tabla intermedia. Elegimos `Juego`, porque es desde donde asignaremos las plataformas.

En `Juego.js`, añade a `relations`:

```js
    // Lado PROPIETARIO de la N:M: aquí se describe la tabla intermedia.
    //   juego_plataforma (juego_id, plataforma_id)
    plataformas: {
      type: 'many-to-many',
      target: 'Plataforma',
      inverseSide: 'juegos',
      joinTable: {
        name: 'juego_plataforma',
        joinColumn: { name: 'juego_id' },              // columna que apunta a ESTA entidad (Juego)
        inverseJoinColumn: { name: 'plataforma_id' },  // columna que apunta a la OTRA (Plataforma)
      },
    },
```

En `Plataforma.js`, el lado inverso (sin `joinTable`):

```js
  relations: {
    juegos: { type: 'many-to-many', target: 'Juego', inverseSide: 'plataformas' },
  },
```

Al reiniciar, TypeORM crea la tabla:

```sql
CREATE TABLE "juego_plataforma" (
  "juego_id" integer NOT NULL,
  "plataforma_id" integer NOT NULL,
  FOREIGN KEY ("juego_id") REFERENCES "juego" ("id") ON DELETE CASCADE,
  FOREIGN KEY ("plataforma_id") REFERENCES "plataforma" ("id") ON DELETE CASCADE,
  PRIMARY KEY ("juego_id", "plataforma_id")
)
```

Compáralo con Doctrine (Symfony):

| TypeORM (EntitySchema) | Doctrine |
|---|---|
| `type: 'many-to-many'` + `joinTable` | `#[ORM\ManyToMany(inversedBy: 'juegos')]` + `#[ORM\JoinTable]` |
| `type: 'many-to-many'` sin `joinTable` | `#[ORM\ManyToMany(mappedBy: 'plataformas')]` |

## 3.3 De ids a entidades

El formulario envía ids (`plataformaIds: [1, 4]`), pero para guardar la relación hay que asignar **entidades**. En `plataformas.service.js`:

```js
import { In } from 'typeorm';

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
```

`In(ids)` genera `WHERE id IN (1, 4)`: una sola consulta para todas, en lugar de una por plataforma.

## 3.4 Guardar la relación

Ahora viene la magia. En `juegos.service.js`:

```js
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
```

Activa `logging: true` y edita un juego que estaba en PC y Switch para dejarlo en PC y PS5. Verás algo así:

```sql
INSERT INTO "juego_plataforma"("juego_id", "plataforma_id") VALUES (1, 2)
DELETE FROM "juego_plataforma" WHERE (("juego_id" = 1 AND "plataforma_id" = 4))
```

TypeORM **no** borra todo para volver a insertarlo: calcula la diferencia. Para eso necesita saber qué plataformas había antes, y por eso `findOne` tiene que cargarlas:

```js
export async function findOne(id) {
  const juego = await repo().findOne({
    where: { id },
    relations: { genero: true, plataformas: true },
    order: { plataformas: { nombre: 'ASC' } },
  });
  if (!juego) throw new HttpError(404, `No existe el juego ${id}`);
  return juego;
}
```

## 3.5 Validar la lista de ids

En `juegos.validation.js`, añade `plataformaIds` usando `idList` de `validation.js`:

```js
    plataformaIds: idList(body.plataformaIds, 'Plataformas', errors),
```

Mira cómo es `idList` por dentro. Tiene que contemplar tres casos por culpa de cómo envían los navegadores los checkboxes:

```js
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
```

## 3.6 Checkboxes en el formulario

En `views/juegos/form.ejs` hay un checkbox por plataforma, **todos con el mismo `name`**:

```ejs
<fieldset class="checks">
  <legend>Plataformas</legend>
  <% const marcadas = [].concat(juego.plataformaIds ?? []).map(String); %>
  <% plataformas.forEach((p) => { %>
    <label class="check">
      <input type="checkbox" name="plataformaIds" value="<%= p.id %>" <%= marcadas.includes(String(p.id)) ? 'checked' : '' %>>
      <%= p.nombre %>
    </label>
  <% }) %>
</fieldset>
```

Si marcas PC (1) y Switch (4), el navegador envía `plataformaIds=1&plataformaIds=4`, y Express lo convierte en `req.body.plataformaIds = ['1', '4']`.

Pero cuidado con una trampa: **si no marcas ninguno, el navegador no envía el campo**. Para `validateJuego`, `undefined` significa "no cambies las plataformas", así que nunca podríamos quitarlas todas. Por eso en `juegos.web.js` el formulario lo trata como lista vacía:

```js
const fromBody = (body) => ({
  titulo: body.titulo,
  anio: body.anio,
  descripcion: body.descripcion,
  generoId: body.generoId,
  plataformaIds: body.plataformaIds ?? [],
});
```

En la API no hace falta: quien envía JSON puede mandar `"plataformaIds": []` explícitamente.

## 3.7 Filtrar el catálogo por plataforma

Añade en `findAll` la carga de plataformas y el filtro. Hay una trampa interesante:

```js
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
  // ...
}
```

¿Por qué dos `JOIN` con las plataformas (`p` y `pf`)? Prueba primero la versión "obvia":

```js
if (plataformaId) qb.andWhere('p.id = :plataformaId', { plataformaId });
```

y filtra por PC. Los juegos aparecen, pero **cada uno solo con la etiqueta "PC"**: el `WHERE` ha quitado las filas de las otras plataformas antes de que TypeORM monte los objetos. Con dos `JOIN`, uno (`pf`) sirve para **filtrar** y el otro (`p`) para **cargar** todas las plataformas.

## 3.8 Número de juegos por plataforma

En `plataformas.service.js`, cambia `findAll` para que devuelva `numJuegos` (el listado de plataformas tiene esa columna). Es igual que en los géneros. TypeORM sabe que tiene que pasar por la tabla intermedia:

```js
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
```

## 3.9 ¿Y si borro una plataforma?

Con los géneros decidimos **RESTRICT**: no se puede borrar un género con juegos. Con las plataformas tomamos otra decisión. Si borras "Stadia", los juegos siguen existiendo y simplemente dejan de estar en esa plataforma. La tabla intermedia tiene `ON DELETE CASCADE`, así que se borran las filas de `juego_plataforma` que apuntaban a ella, pero **no** los juegos.

No hay una respuesta "correcta": es una decisión de diseño. ¿Qué tiene más sentido en cada caso?

## 3.10 Comprueba

1. Crea un juego marcando tres plataformas. Edítalo, desmarca una y marca otra. Edítalo y desmárcalas todas.
2. Filtra el catálogo por plataforma: cada juego debe seguir mostrando **todas** sus etiquetas.
3. Por la API:

```bash
curl -b cookies.txt -H "Content-Type: application/json" \
     -d '{"titulo":"Mario Kart 8","anio":2017,"plataformaIds":[4]}' http://localhost:3000/api/juegos
curl -b cookies.txt -X PATCH -H "Content-Type: application/json" \
     -d '{"plataformaIds":[1,4,99]}' http://localhost:3000/api/juegos/1
```

La segunda debe responder `400 No existen las plataformas: 99`.
