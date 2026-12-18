# GameShelf (solución)

Colección de videojuegos con Express 5 + TypeORM (SQLite) + EJS. Continuación de la
agenda de contactos (`node-contactos-orm`) para 1º de DAW: misma estructura, pero
con relaciones N:M, N:M con atributos, agregados, roles y subida de ficheros.

## Arrancar

    npm install
    npm run seed         # crea la base de datos con datos de ejemplo (¡la borra antes!)
    npm run dev          # http://localhost:3000

Usuarios del seed (contraseña `12345678`):

| Email | Rol |
|---|---|
| admin@gameshelf.test | admin |
| ana@gameshelf.test | user |
| leo@gameshelf.test | user |

Sin seed, el **primer usuario que se registra** es el administrador.

## Modelo de datos

    genero 1 ──── N juego N ──── M plataforma      (tabla juego_plataforma)
                      1
                      │
                      N
    user   1 ──── N entrada                         (tabla biblioteca: estado, nota, horas, resena)

| Entidad | Tabla | Relaciones |
|---|---|---|
| `User` | user | 1:N entradas. Columna `role` (`user` / `admin`) |
| `Genero` | genero | 1:N juegos (RESTRICT: no se borra con juegos) |
| `Plataforma` | plataforma | N:M juegos (lado inverso) |
| `Juego` | juego | N:1 genero, N:M plataformas (lado propietario, `joinTable`), 1:N entradas |
| `Entrada` | biblioteca | N:1 user, N:1 juego (CASCADE). UNIQUE (user, juego) |

## Permisos

| | Usuario | Admin |
|---|---|---|
| Ver catálogo, fichas y ranking | ✔ | ✔ |
| Gestionar **su** biblioteca | ✔ | ✔ |
| Crear/editar/borrar juegos, géneros y plataformas; subir portadas | 403 | ✔ |

Cada usuario solo puede ver y modificar sus propias entradas de biblioteca: las de
otros responden 404 (protección frente a IDOR).

## API (todas requieren sesión)

    GET    /api/juegos?q=&genero=&plataforma=   catálogo con notaMedia y numJugadores
    GET    /api/juegos/:id                      ficha con estadísticas y reseñas
    POST   /api/juegos                          admin  { titulo, anio, descripcion, generoId, plataformaIds: [1, 4] }
    PATCH  /api/juegos/:id                      admin
    DELETE /api/juegos/:id                      admin
    POST   /api/juegos/:id/portada              admin  multipart/form-data, campo "portada" (jpg/png/webp/gif, 2 MB)

    GET/POST/PATCH/DELETE /api/generos[/:id]    escribir: admin. DELETE 409 si tiene juegos
    GET/POST/PATCH/DELETE /api/plataformas[/:id] escribir: admin. DELETE quita la plataforma de los juegos

    GET    /api/biblioteca?estado=jugando       mis entradas
    GET    /api/biblioteca/resumen              { total, horas, porEstado }
    GET    /api/biblioteca/:id
    POST   /api/biblioteca                      { juegoId, estado?, nota?, horas?, resena? }  409 si ya lo tengo
    PATCH  /api/biblioteca/:id
    DELETE /api/biblioteca/:id

    GET    /api/ranking                         { mejorValorados, masJugados, masPopulares }

## Estructura

    src/
      server.js, app.js, data-source.js, errors.js
      validation.js        validaciones comunes (parseId, requiredString, optionalInt, idList…)
      seed.js              datos de ejemplo
      entities/            User, Genero, Plataforma, Juego, Entrada
      auth/                registro, login, logout, requireAuth, requireAdmin
      generos/ plataformas/ juegos/ biblioteca/ ranking/
                           *.service.js (repositorio), *.validation.js, *.web.js, *.api.js
      juegos/juegos.upload.js   configuración de multer
      views/               plantillas EJS
      public/              styles.css y uploads/ (portadas)

## Tutorial

`tutorial/content/posts/` contiene el guion paso a paso (Hugo), en 8 fases. Los
alumnos parten de [node-videojuegos-orm-esqueleto](https://github.com/victorponz/node-videojuegos-orm-esqueleto).
