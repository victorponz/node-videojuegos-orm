---
typora-copy-images-to: ../../assets/
typora-root-url: ../../../
layout: post
slug: ampliaciones
conToc: true
title : 7. Ampliaciones
date: 2026-12-14T09:00:00+01:00
---

La aplicación ya está completa. Si quieres seguir practicando (o necesitas ideas para el proyecto), aquí tienes ampliaciones ordenadas de más fácil a más difícil. Al lado de cada una se indica qué se practica.

## 7.1 Nivel 1: retoques

1. **Ordenar el catálogo** (*QueryBuilder, filtros GET*). Añade un `<select name="orden">` al buscador con "Título", "Año (más nuevos)" y "Año (más antiguos)". En `findAll` cambia el `orderBy` según el valor. Ojo: no metas el texto del usuario directamente en `orderBy`. Usa un objeto con las opciones permitidas.
2. **Nota solo si no está pendiente** (*validación*). No tiene sentido puntuar un juego que no has empezado. Haz que `validateEntrada` dé un error si `estado` es `pendiente` y hay `nota`.
3. **Quitar la portada** (*rutas, ficheros*). Botón "Quitar portada" en la ficha (solo admin) que deje `portada = null` y borre el fichero.
4. **Contador en el menú** (*res.locals, middleware*). Muestra al lado de "Mi biblioteca" cuántos juegos tienes "jugando".

## 7.2 Nivel 2: funcionalidades nuevas

5. **Paginación** (*`take` y `skip`*). Muestra el catálogo de 12 en 12 con `?pagina=2`. Necesitarás `qb.take(12).skip((pagina - 1) * 12)` y `getManyAndCount()` para saber cuántas páginas hay. Recuerda conservar los filtros en los enlaces "anterior" y "siguiente".
6. **Perfil público** (*relaciones, privacidad*). Página `/usuarios/:id` con el nombre del usuario, su resumen y sus juegos completados. ¿Qué datos **no** deberías mostrar?
7. **Juego aleatorio** (*SQL*). Botón "¿A qué juego?" en "Mi biblioteca" que te lleve a un juego al azar de tus pendientes. Pista: `ORDER BY RANDOM() LIMIT 1`.
8. **Más rankings** (*agregados*). El género con más horas jugadas o el usuario con más juegos completados. Añádelos a la página de ranking.
9. **Comprobar los números mágicos** (*ficheros, seguridad*). Después de que multer guarde el fichero, lee sus primeros bytes con `fs.open` + `read` y comprueba que coinciden con el tipo declarado. Si no, bórralo y devuelve 400.

## 7.3 Nivel 3: nuevas relaciones

10. **Lista de deseos** (*N:M sin atributos con `User`*). Un usuario puede marcar juegos que quiere tener. Es una `many-to-many` entre `User` y `Juego`, con tabla `deseo`. ¿Por qué aquí no hace falta una entidad intermedia? ¿Y si quisieras guardar la fecha en que lo añadiste?
11. **Seguir a otros usuarios** (*N:M de una entidad consigo misma*). Un usuario sigue a muchos y le siguen muchos. Es una `many-to-many` de `User` con `User` (tabla `seguidor`: `seguidor_id`, `seguido_id`). Añade una página "Actividad" con las últimas entradas actualizadas por la gente a la que sigues.
12. **Etiquetas libres** (*N:M, crear al vuelo*). El administrador escribe etiquetas separadas por comas ("cooperativo, pixel art, difícil"). Las que no existan se crean y las demás se reutilizan.
13. **Me gusta en las reseñas** (*N:M con restricción*). Un usuario puede dar "me gusta" a una reseña de otro, una sola vez y nunca a la suya. Ordena las reseñas por número de "me gusta".

## 7.4 Para el proyecto

Si te ha gustado la estructura de GameShelf, puedes usarla para otros temas. Fíjate en que todas estas ideas tienen el mismo esqueleto: **un catálogo común** (1:N y N:M) y **una colección personal con datos propios** (N:M con atributos):

| Aplicación | Catálogo | Colección personal (N:M con atributos) |
|---|---|---|
| Series | Series, plataformas de streaming, géneros | Temporada y capítulo por el que voy, nota |
| Libros | Libros, autores (N:M), editoriales | Páginas leídas, fecha de fin, reseña |
| Música | Álbumes, artistas, géneros | Escuchas, canción favorita |
| Recetas | Recetas, ingredientes (N:M **con cantidad**) | Veces que la he cocinado, nota |
| Gimnasio | Ejercicios, grupos musculares | Series, repeticiones y peso por sesión |
