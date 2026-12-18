---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: plataformas
conToc: true
title : 1. Plataformas
date: 2026-12-14T15:00:00+01:00
---

Empezamos con algo que ya sabes hacer: un CRUD sencillo. Las plataformas (PC, PlayStation 5, Nintendo Switch…) son casi iguales que los géneros, que tienes resueltos en el esqueleto. Úsalos como modelo.

## 1.1 La entidad Plataforma

Abre `src/entities/Genero.js` y compáralo con `src/entities/Plataforma.js`. A la plataforma le falta la columna `nombre`:

```js
export const PlataformaSchema = new EntitySchema({
  name: 'Plataforma',
  target: Plataforma,
  tableName: 'plataforma',
  columns: {
    id:     { type: 'integer', primary: true, generated: true },
    nombre: { type: 'varchar', length: 50, unique: true },
  },
});
```

Por ahora no tiene relaciones. La relación con los juegos (N:M) llega en la fase 3.

Como `synchronize` está a `true` en `data-source.js`, al guardar el fichero `node --watch` reinicia el servidor y TypeORM añade la columna a la tabla. Si alguna vez la sincronización da problemas en SQLite, borra `videojuegos.sqlite` y vuelve a arrancar.

## 1.2 El servicio

En `src/plataformas/plataformas.service.js` hay cuatro funciones con `todo('fase 1')`. Repasa cómo se hacen en `generos.service.js` y escríbelas:

```js
export function findAll() {
  return repo().find({ order: { nombre: 'ASC' } });
}

export async function findOne(id) {
  const plataforma = await repo().findOneBy({ id });
  if (!plataforma) throw new HttpError(404, `No existe la plataforma ${id}`);
  return plataforma;
}

export async function update(id, data) {
  const plataforma = await findOne(id);
  Object.assign(plataforma, data);
  return save(plataforma);
}

export async function remove(id) {
  const plataforma = await findOne(id);
  await repo().remove(plataforma);
}
```

Recuerda lo que hace cada operación del repositorio:

| Código | SQL |
|---|---|
| `repo().find({ order: { nombre: 'ASC' } })` | `SELECT * FROM plataforma ORDER BY nombre ASC` |
| `repo().findOneBy({ id })` | `SELECT * FROM plataforma WHERE id = ? LIMIT 1` |
| `repo().save(entidad)` sin id | `INSERT` |
| `repo().save(entidad)` con id | `UPDATE` |
| `repo().remove(entidad)` | `DELETE` |

> Pon `logging: true` en `data-source.js` para ver en la consola el SQL que genera cada operación.

`save()` ya está hecha en el esqueleto: captura el error de `UNIQUE` y lo convierte en un **409 Conflict** ("Ya existe una plataforma con ese nombre").

## 1.3 Comprueba

En el navegador, con el usuario administrador:

1. Ve a **Plataformas** y crea: PC, PlayStation 5, Xbox Series, Nintendo Switch y Móvil.
2. Intenta crear "PC" otra vez: debe salir el error en el formulario.
3. Edita una y bórrala.

Y con la API (puedes usar Postman, Thunder Client o `curl`). Primero inicia sesión guardando la cookie:

```bash
curl -c cookies.txt -d "email=tu@email.com&password=tucontraseña" http://localhost:3000/login
curl -b cookies.txt http://localhost:3000/api/plataformas
curl -b cookies.txt -H "Content-Type: application/json" -d '{"nombre":"Steam Deck"}' http://localhost:3000/api/plataformas
curl -b cookies.txt -H "Content-Type: application/json" -d '{"nombre":"", "color":"rojo"}' http://localhost:3000/api/plataformas
```

La última petición debe responder:

```json
{"statusCode":400,"message":["La propiedad color no está permitida","Nombre: es obligatorio"]}
```

Repite la segunda petición con la cookie de un usuario **no** administrador: tiene que dar **403**.

## 1.4 Preguntas

1. ¿Por qué `findOne` es `async` y `findAll` no, si las dos consultan la base de datos? (Pista: ¿qué devuelve `repo().find()`? ¿Qué hace `findOne` **después** de consultar?)
2. En `plataformas.api.js`, ¿por qué `GET /api/plataformas` no lleva `requireAdmin` y `POST` sí?
