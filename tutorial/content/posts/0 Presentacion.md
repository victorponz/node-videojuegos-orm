---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: presentacion
conToc: true
title : 0. Presentación y punto de partida
date: 2026-12-14T16:00:00+01:00
---

En la agenda de contactos aprendimos lo básico: Express, EJS, TypeORM, formularios, sesiones y relaciones **1:N**. Ahora vamos a usar todo eso en una aplicación más grande y con más gracia: **GameShelf**, tu colección de videojuegos.

Cada usuario tendrá su **biblioteca**: los juegos que tiene, en qué estado está cada uno (pendiente, jugando, completado, abandonado), la nota que le pone, las horas que lleva y una reseña. Con los datos de todos los usuarios calcularemos la **nota media** de cada juego y un **ranking**.

## 0.1 Qué vamos a aprender

| Fase | Qué se construye | Concepto nuevo |
|---|---|---|
| 0 | Arrancar el esqueleto | Roles: usuario y administrador (401 frente a 403) |
| 1 | Plataformas | Repaso: entidad + servicio CRUD |
| 2 | Juegos y géneros | Repaso de la relación **1:N**, búsqueda con `LIKE` y filtros por GET |
| 3 | Plataformas de cada juego | Relación **N:M** con tabla intermedia y checkboxes |
| 4 | Mi biblioteca | **N:M con atributos** (entidad intermedia) y seguridad: cada uno ve solo lo suyo |
| 5 | Estadísticas y ranking | Agregados: `AVG`, `SUM`, `COUNT`, `GROUP BY`, `HAVING` |
| 6 | Portadas | **Subida de ficheros** con multer |
| 7 | Ampliaciones | Ideas para seguir por tu cuenta |

## 0.2 El modelo de datos

```
genero 1 ──── N juego N ──── M plataforma
                  1            (tabla intermedia juego_plataforma: juego_id, plataforma_id)
                  │
                  N
user   1 ──── N entrada        (tabla biblioteca: user_id, juego_id, estado, nota, horas, resena)
```

Leído en voz alta:

* Un **género** tiene muchos juegos; un juego tiene (como mucho) un género → **1:N**, como país y provincia.
* Un **juego** sale en muchas **plataformas** y una plataforma tiene muchos juegos → **N:M**. Hace falta una tabla intermedia `juego_plataforma` que solo guarda parejas de ids.
* Un **usuario** tiene muchos juegos en su biblioteca y un juego está en la biblioteca de muchos usuarios → también **N:M**, pero esta vez la relación **tiene datos propios** (estado, nota, horas, reseña). Por eso la tabla intermedia `biblioteca` es una entidad más: `Entrada`.

> Esta diferencia entre "N:M sin datos" (juego-plataforma) y "N:M con datos" (usuario-juego) es lo más importante del tutorial. La veremos con calma en las fases 3 y 4.

## 0.3 Descargar y arrancar el esqueleto

El esqueleto es un proyecto que ya **funciona**, pero con huecos. Trae hecho:

* `app.js`, `server.js`, `errors.js` y la autenticación (`auth/`), como en la agenda.
* `validation.js`: funciones de validación reutilizables.
* Todas las **vistas** EJS y la hoja de estilos.
* Todos los **routers** web y API (`*.web.js` y `*.api.js`).
* El módulo de **géneros** completo, como ejemplo resuelto.
* `seed.js`, que llena la base de datos con juegos y usuarios de ejemplo (funcionará cuando termines la fase 4).

Lo que **tú** vas a escribir está en las entidades (`entities/`), en los servicios (`*.service.js`) y en alguna validación. Busca los comentarios `TODO fase N`:

```bash
grep -rn "TODO" src
```

Arráncalo:

```bash
cd node-videojuegos-orm-esqueleto
npm install
npm run dev          # http://localhost:3000
```

Ve a `http://localhost:3000/register` y crea una cuenta. Después prueba los enlaces del menú:

* **Géneros** funciona: crea "RPG", "Plataformas", "Indie"…
* **Catálogo**, **Plataformas**, **Mi biblioteca** y **Ranking** muestran `Error 501 · Por implementar (fase N)`.

Ese 501 lo lanza la función `todo()` que hemos añadido a `errors.js`:

```js
// Marca una función como pendiente de implementar. La página o la API
// responderán con un 501 que indica en qué fase del guion se hace.
export function todo(fase) {
  throw new HttpError(501, `Por implementar (${fase})`);
}
```

El código **501 Not Implemented** existe de verdad en HTTP: significa "el servidor no sabe hacer esto todavía". Tu objetivo es que desaparezcan todos.

## 0.4 Usuarios y administradores

En la agenda cada usuario podía hacerlo todo. Aquí no: el **catálogo** (juegos, géneros y plataformas) es común a todos, así que no podemos dejar que cualquiera lo modifique. Tendremos dos **roles**:

| Rol | Puede |
|---|---|
| `user` | Ver el catálogo y el ranking; gestionar **su** biblioteca |
| `admin` | Todo lo anterior y además crear, editar y borrar juegos, géneros y plataformas |

El rol es una columna más de `User`:

```js
role: { type: 'varchar', length: 10, default: 'user' },
```

¿Y cómo se crea el primer administrador? Con un truco sencillo en `auth.service.js`: **el primer usuario que se registra es el administrador**.

```js
const role = (await repo().count()) === 0 ? 'admin' : 'user';
```

Por eso, al registrarte en una base de datos vacía, verás la etiqueta <span style="background:#2563eb;color:#fff;padding:0 .3rem;border-radius:4px;font-size:.8rem">admin</span> junto a tu nombre.

### Autenticación frente a autorización

Son dos preguntas distintas y cada una tiene su middleware en `auth.middleware.js`:

```js
// Autenticación: ¿quién eres? (como en la agenda)
export function requireAuth(req, res, next) {
  if (req.user) return next();
  if (isApi(req)) return next(new HttpError(401, 'No has iniciado sesión'));
  res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
}

// Autorización: además de estar identificado, hay que ser administrador.
// 401 = no sé quién eres; 403 = sé quién eres, pero no puedes hacerlo.
export function requireAdmin(req, res, next) {
  if (req.user?.role === 'admin') return next();
  next(new HttpError(403, 'Solo un administrador puede hacer esto'));
}
```

Los middlewares se pueden encadenar. En `app.js`:

```js
// Cualquier usuario identificado
app.use('/juegos', requireAuth, juegosWeb);   // leer: todos; escribir: requireAdmin dentro
app.use('/biblioteca', requireAuth, bibliotecaWeb);

// Solo administradores: primero requireAuth (¿quién eres?) y después requireAdmin (¿puedes?)
app.use('/generos', requireAuth, requireAdmin, generosWeb);
app.use('/plataformas', requireAuth, requireAdmin, plataformasWeb);
```

Y dentro de `juegos.web.js`, solo las rutas que modifican llevan `requireAdmin`:

```js
router.get('/new', requireAdmin, async (req, res) => { ... });
router.post('/', requireAdmin, async (req, res) => { ... });
```

En las vistas, `loadUser` deja `isAdmin` en `res.locals`, así que podemos esconder los botones que no sirven:

```ejs
<% if (isAdmin) { %><a href="/juegos/new" class="btn btn-primary">+ Nuevo juego</a><% } %>
```

> **Importante:** esconder un botón **no** es seguridad. Un usuario listo puede enviar el formulario con `curl`. Lo que protege de verdad es el `requireAdmin` del servidor; el `if (isAdmin)` de la vista solo sirve para no mostrar botones inútiles.

### Comprueba

1. Registra un segundo usuario en otra ventana de incógnito. No debe ver los enlaces "Géneros" ni "Plataformas".
2. Con ese usuario, escribe a mano `http://localhost:3000/generos`. Debe salir **Error 403**.

## 0.5 Validación reutilizable

En la agenda cada `*.validation.js` repetía las mismas comprobaciones. Ahora están en `src/validation.js` y cada módulo solo las usa. Por ejemplo, la validación de géneros queda así:

```js
export function validateGenero(body, { partial = false } = {}) {
  const errors = [];
  checkBody(body, ['nombre'], errors);   // objeto y sin propiedades extra

  const data = {};
  if (!partial || body.nombre !== undefined) data.nombre = requiredString(body.nombre, 'Nombre', errors, { max: 50 });

  if (errors.length) throw new HttpError(400, errors);
  return defined(data);                  // quita las claves undefined
}
```

| Función | Para qué |
|---|---|
| `parseId(raw)` | Id de la URL. 400 si no es un entero positivo |
| `checkBody(body, allowed, errors)` | El body es un objeto y no trae propiedades no permitidas |
| `requiredString(v, campo, errors, { max })` | Texto obligatorio, sin espacios a los lados |
| `optionalString(v, campo, errors, { max })` | Texto opcional: `''` o `null` → `null` |
| `optionalInt(v, campo, errors, { min, max })` | Entero opcional: `''` o `null` → `null` |
| `idList(v, campo, errors)` | Lista de ids (la usaremos con los checkboxes de la fase 3) |
| `defined(obj)` | Copia solo las claves que no son `undefined` |

Fíjate en que todas reciben la lista `errors` y **añaden** a ella en lugar de lanzar una excepción. Así el formulario puede mostrar todos los errores a la vez.

¡A por la fase 1!
