---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: biblioteca
conToc: true
title : 4. Mi biblioteca (N:M con atributos)
date: 2026-12-14T12:00:00+01:00
---

Llegamos a la parte central de la aplicación: cada usuario guarda **sus** juegos, con el estado, la nota, las horas y una reseña.

## 4.1 Otra N:M, pero distinta

Un usuario tiene muchos juegos y un juego está en la biblioteca de muchos usuarios: es una relación **N:M**, como juego-plataforma. ¿Usamos otra vez `many-to-many`?

**No**, y la razón es importante. Fíjate en lo que queremos guardar:

| user_id | juego_id | estado | nota | horas | resena |
|---|---|---|---|---|---|
| 2 | 1 | completado | 10 | 62 | Precioso y difícil… |
| 2 | 8 | jugando | 10 | 35 | |
| 3 | 1 | jugando | 8 | 18 | |

La tabla intermedia tiene **datos propios**: `estado`, `nota`, `horas`, `resena`. Una tabla `many-to-many` de TypeORM solo puede tener las dos claves ajenas, sin nada más.

Cuando una relación N:M tiene atributos, se convierte en **una entidad más** con dos relaciones `many-to-one`:

```
user 1 ──── N entrada N ──── 1 juego
```

Es la misma solución que en Doctrine o JPA, y la misma que en el modelo entidad-relación de Bases de Datos: la relación con atributos se convierte en tabla.

Llamaremos a la entidad `Entrada` ("una entrada de mi biblioteca") y a su tabla `biblioteca`.

## 4.2 La entidad Entrada

En `src/entities/Entrada.js`:

```js
export const ESTADOS = ['pendiente', 'jugando', 'completado', 'abandonado'];

export const EntradaSchema = new EntitySchema({
  name: 'Entrada',
  target: Entrada,
  tableName: 'biblioteca',
  columns: {
    id:        { type: 'integer', primary: true, generated: true },
    estado:    { type: 'varchar', length: 20, default: 'pendiente' },
    nota:      { type: 'integer', nullable: true },   // de 1 a 10, o null si aún no la ha puntuado
    horas:     { type: 'integer', default: 0 },
    resena:    { type: 'text', nullable: true },
    updatedAt: { type: 'datetime', name: 'updated_at', updateDate: true },
  },
  relations: {
    user: {
      type: 'many-to-one',
      target: 'User',
      inverseSide: 'entradas',
      joinColumn: { name: 'user_id' },
      nullable: false,
      onDelete: 'CASCADE', // si se borra el usuario, se borra su biblioteca
    },
    juego: {
      type: 'many-to-one',
      target: 'Juego',
      inverseSide: 'entradas',
      joinColumn: { name: 'juego_id' },
      nullable: false,
      onDelete: 'CASCADE', // si se borra el juego del catálogo, desaparece de las bibliotecas
    },
  },
  // Un usuario no puede tener el mismo juego dos veces
  uniques: [{ name: 'UQ_biblioteca_user_juego', columns: ['user', 'juego'] }],
});
```

Cosas nuevas:

* **`updateDate: true`**: TypeORM actualiza la fecha solo, cada vez que se guarda la entrada. La usaremos para ordenar "lo último que he tocado".
* **`nullable: false`** en las relaciones: una entrada sin usuario o sin juego no tiene sentido.
* **`onDelete: 'CASCADE'`**: al contrario que con los géneros, aquí sí queremos que el borrado se propague.
* **`uniques`**: una restricción `UNIQUE` sobre **dos columnas a la vez**. Puede haber muchas filas con `user_id = 2` y muchas con `juego_id = 1`, pero solo una con la pareja `(2, 1)`.

No olvides los lados inversos. En `Juego.js`:

```js
    entradas: { type: 'one-to-many', target: 'Entrada', inverseSide: 'juego' },
```

Y en `User.js`, descomenta:

```js
  relations: {
    entradas: { type: 'one-to-many', target: 'Entrada', inverseSide: 'user' },
  },
```

## 4.3 Validación

En `biblioteca.validation.js`, la misma función sirve para tres casos:

```js
// create = true: al añadir un juego hace falta juegoId; el resto es opcional.
// partial = true: para PATCH (todos los campos opcionales).
export function validateEntrada(body, { create = false, partial = false } = {}) {
  const errors = [];
  checkBody(body, create ? ['juegoId', ...CAMPOS] : CAMPOS, errors);

  const data = {
    nota:   optionalInt(body.nota, 'Nota', errors, { min: 1, max: 10 }),
    horas:  optionalInt(body.horas, 'Horas', errors, { min: 0, max: 100000 }),
    resena: optionalString(body.resena, 'Reseña', errors, { max: 2000 }),
  };
  if (data.horas === null) data.horas = 0; // horas vacío = 0 horas

  if (create) {
    if (body.juegoId === undefined || body.juegoId === null || body.juegoId === '') errors.push('Juego: es obligatorio');
    else data.juegoId = optionalInt(body.juegoId, 'Juego', errors);
  }

  // estado: obligatorio al editar con el formulario completo; opcional al crear (por defecto "pendiente") y en PATCH
  if (body.estado !== undefined || (!create && !partial)) {
    if (!ESTADOS.includes(body.estado)) errors.push(`Estado: debe ser uno de ${ESTADOS.join(', ')}`);
    else data.estado = body.estado;
  }

  if (errors.length) throw new HttpError(400, errors);
  return defined(data);
}
```

¿Por qué comprobar `ESTADOS.includes(...)` si en el formulario hay un `<select>` y no se puede escribir otra cosa? Porque **nunca hay que fiarse del cliente**: cualquiera puede enviar `estado=hackeado` con `curl` o cambiando el HTML con las herramientas de desarrollador.

## 4.4 El servicio: cada uno, lo suyo

Esta es la lección de seguridad más importante del tutorial. Imagina que el servicio fuera así:

```js
// ¡MAL!
export async function findOne(id) {
  return repo().findOneBy({ id });
}
```

Ana edita su entrada en `/biblioteca/1/edit`. Leo ve la URL, escribe `/biblioteca/1/edit` en su navegador… y puede **cambiar la reseña de Ana**. Este fallo tiene nombre: **IDOR** (*Insecure Direct Object Reference*). Está entre los más frecuentes en aplicaciones reales, según OWASP.

La solución es que **todas** las funciones reciban el id del usuario de la sesión y filtren por él:

```js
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
```

El `userId` sale siempre de `req.user.id` (la sesión), **nunca** del body ni de la URL:

```js
router.get('/:id/edit', async (req, res) => {
  const entrada = await service.findOne(req.user.id, parseId(req.params.id));
  // ...
});
```

Con esto, `update` y `remove` quedan protegidas sin hacer nada más, porque empiezan llamando a `findOne`:

```js
export async function update(userId, id, data) {
  const entrada = await findOne(userId, id);
  Object.assign(entrada, data);
  return repo().save(entrada);
}

export async function remove(userId, id) {
  const entrada = await findOne(userId, id);
  await repo().remove(entrada);
}
```

### Listar y comprobar

```js
export function findAll(userId, { estado } = {}) {
  return repo().find({
    where: { user: { id: userId }, ...(estado && { estado }) },
    relations: { juego: { genero: true } }, // relaciones anidadas: entrada -> juego -> género
    order: { updatedAt: 'DESC' },
  });
}

// ¿Tengo este juego en mi biblioteca? Devuelve la entrada o null
export function findByJuego(userId, juegoId) {
  return repo().findOne({ where: { user: { id: userId }, juego: { id: juegoId } } });
}
```

* `...(estado && { estado })` añade `estado` al `where` solo si viene. Si `estado` es `undefined`, `...undefined` no añade nada.
* `relations: { juego: { genero: true } }` carga relaciones **anidadas**: la entrada, su juego y el género del juego, todo en una consulta.

`findByJuego` la usa la ficha del juego para decidir si mostrar "+ Añadir a mi biblioteca" o "Editar mi entrada".

### Añadir

```js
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
```

Fíjate en `{ id: userId }`: para que TypeORM rellene `user_id` le basta un objeto con el id. No hace falta hacer una consulta para cargar el usuario entero.

### El resumen: GROUP BY

Arriba de "Mi biblioteca" se muestran unas tarjetas: total de juegos, horas jugadas y cuántos hay en cada estado. Las calculamos con una sola consulta agrupada:

```js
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
```

La consulta devuelve una fila por estado **que exista**. Si no tienes ningún juego abandonado, no hay fila "abandonado". Por eso empezamos con todos los estados a 0 (`Object.fromEntries(...)`) y luego rellenamos.

## 4.5 Datos de ejemplo

Con todas las entidades terminadas ya funciona el script de datos de ejemplo:

```bash
npm run seed
```

> **Cuidado:** borra la base de datos y la crea de nuevo.

Crea 14 juegos, 9 géneros, 5 plataformas y tres usuarios (contraseña `12345678`):

| Email | Rol |
|---|---|
| `admin@gameshelf.test` | admin |
| `ana@gameshelf.test` | user |
| `leo@gameshelf.test` | user |

Échale un vistazo a `src/seed.js`: verás que crear datos con entidades es muy cómodo, incluso las relaciones N:M (`plataformas: plats.map((p) => plataformas[p])`).

## 4.6 Comprueba

1. Entra como Ana. Añade un juego desde su ficha, edita la entrada con nota, horas y reseña, y fíltrala por estado en "Mi biblioteca".
2. Apunta el id de una entrada de Ana (aparece en la URL de "Editar"). Entra como Leo en otra ventana de incógnito y escribe esa URL: tiene que salir **404**.
3. Lo mismo por la API:

```bash
curl -c leo.txt -d "email=leo@gameshelf.test&password=12345678" http://localhost:3000/login
curl -b leo.txt http://localhost:3000/api/biblioteca/1              # 404
curl -b leo.txt -X DELETE http://localhost:3000/api/biblioteca/1    # 404, y la entrada de Ana sigue ahí
curl -b leo.txt http://localhost:3000/api/biblioteca/resumen
```

4. Intenta añadir dos veces el mismo juego por la API: la segunda debe responder **409**.
5. Como administrador, borra un juego que esté en la biblioteca de alguien. ¿Qué pasa con su entrada? ¿Por qué?

## 4.7 Preguntas

1. ¿Qué diferencia hay entre la tabla `juego_plataforma` y la tabla `biblioteca`? ¿Por qué una es una entidad y la otra no?
2. Si quisiéramos guardar **la fecha** en que se añadió cada plataforma a cada juego, ¿qué tendríamos que cambiar?
3. ¿Por qué `findOne` responde 404 (y no 403) cuando la entrada es de otro usuario?
