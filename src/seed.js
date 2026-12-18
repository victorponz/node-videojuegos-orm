// Datos de ejemplo: npm run seed
// ¡OJO! Borra la base de datos y la vuelve a crear desde cero.
import bcrypt from 'bcryptjs';
import { AppDataSource } from './data-source.js';
import { Entrada } from './entities/Entrada.js';
import { Genero } from './entities/Genero.js';
import { Juego } from './entities/Juego.js';
import { Plataforma } from './entities/Plataforma.js';
import { User } from './entities/User.js';

await AppDataSource.initialize();
await AppDataSource.synchronize(true); // true = DROP de todas las tablas antes de crearlas

const save = (Entity, objs) => AppDataSource.getRepository(Entity).save(objs);

// ---------- Géneros y plataformas ----------
const generos = Object.fromEntries(
  (await save(Genero, ['Acción', 'Aventura', 'RPG', 'Plataformas', 'Estrategia', 'Deportes', 'Puzle', 'Shooter', 'Indie']
    .map((n) => new Genero(n)))).map((g) => [g.nombre, g]),
);
const plataformas = Object.fromEntries(
  (await save(Plataforma, ['PC', 'PlayStation 5', 'Xbox Series', 'Nintendo Switch', 'Móvil']
    .map((n) => new Plataforma(n)))).map((p) => [p.nombre, p]),
);

// ---------- Juegos ----------
// [título, año, género, plataformas, descripción]
const datos = [
  ['Hollow Knight', 2017, 'Indie', ['PC', 'Nintendo Switch', 'PlayStation 5', 'Xbox Series'], 'Metroidvania de exploración en un reino de insectos en ruinas.'],
  ['Stardew Valley', 2016, 'Indie', ['PC', 'Nintendo Switch', 'Móvil', 'PlayStation 5', 'Xbox Series'], 'Hereda la granja de tu abuelo y empieza una nueva vida en el campo.'],
  ['Celeste', 2018, 'Plataformas', ['PC', 'Nintendo Switch', 'PlayStation 5', 'Xbox Series'], 'Ayuda a Madeline a escalar la montaña Celeste. Plataformas exigentes con una gran historia.'],
  ['The Witcher 3: Wild Hunt', 2015, 'RPG', ['PC', 'PlayStation 5', 'Xbox Series', 'Nintendo Switch'], 'Geralt de Rivia busca a Ciri en un enorme mundo abierto.'],
  ['Elden Ring', 2022, 'RPG', ['PC', 'PlayStation 5', 'Xbox Series'], 'Mundo abierto de fantasía oscura con combates muy exigentes.'],
  ['Minecraft', 2011, 'Aventura', ['PC', 'PlayStation 5', 'Xbox Series', 'Nintendo Switch', 'Móvil'], 'Construye, explora y sobrevive en un mundo hecho de bloques.'],
  ['Portal 2', 2011, 'Puzle', ['PC'], 'Resuelve puzles con una pistola de portales. Tiene modo cooperativo.'],
  ['Hades', 2020, 'Acción', ['PC', 'Nintendo Switch', 'PlayStation 5', 'Xbox Series'], 'Roguelike en el que Zagreo intenta escapar del inframundo.'],
  ['Rocket League', 2015, 'Deportes', ['PC', 'PlayStation 5', 'Xbox Series', 'Nintendo Switch'], 'Fútbol con coches propulsados por cohetes.'],
  ['Age of Empires II', 1999, 'Estrategia', ['PC', 'Xbox Series'], 'Estrategia en tiempo real clásica, ahora en edición definitiva.'],
  ['Among Us', 2018, 'Indie', ['PC', 'Móvil', 'Nintendo Switch'], 'Descubre quién es el impostor antes de que sea tarde.'],
  ['Valorant', 2020, 'Shooter', ['PC'], 'Shooter táctico 5 contra 5 con habilidades.'],
  ['Tetris Effect', 2018, 'Puzle', ['PC', 'PlayStation 5', 'Xbox Series', 'Nintendo Switch'], 'El Tetris de siempre con música y efectos que reaccionan a tu partida.'],
  ['Hollow Knight: Silksong', 2025, 'Indie', ['PC', 'Nintendo Switch', 'PlayStation 5', 'Xbox Series'], 'Continuación de Hollow Knight protagonizada por Hornet.'],
];
const juegos = Object.fromEntries((await save(Juego, datos.map(([titulo, anio, genero, plats, descripcion]) => {
  const j = new Juego(titulo);
  Object.assign(j, { anio, descripcion, genero: generos[genero], plataformas: plats.map((p) => plataformas[p]) });
  return j;
}))).map((j) => [j.titulo, j]));

// ---------- Usuarios (contraseña de todos: 12345678) ----------
const hash = await bcrypt.hash('12345678', 10);
const [, ana, leo] = await save(User, [
  new User('Admin', 'admin@gameshelf.test', hash, 'admin'),
  new User('Ana', 'ana@gameshelf.test', hash),
  new User('Leo', 'leo@gameshelf.test', hash),
]);

// ---------- Bibliotecas ----------
// [usuario, juego, estado, nota, horas, reseña]
const entradas = [
  [ana, 'Hollow Knight', 'completado', 10, 62, 'Precioso y difícil. El mejor metroidvania que he jugado.'],
  [ana, 'Stardew Valley', 'jugando', 9, 120, 'Imposible jugar solo un día más.'],
  [ana, 'Celeste', 'completado', 9, 15, null],
  [ana, 'Elden Ring', 'abandonado', 6, 20, 'Demasiado difícil para mí, pero es espectacular.'],
  [ana, 'Hades', 'jugando', 10, 35, null],
  [ana, 'Portal 2', 'pendiente', null, 0, null],
  [leo, 'Hollow Knight', 'jugando', 8, 18, null],
  [leo, 'Minecraft', 'completado', 9, 300, 'Lo juego desde pequeño con mis amigos.'],
  [leo, 'Rocket League', 'jugando', 8, 150, null],
  [leo, 'Hades', 'completado', 9, 48, 'Cada partida es distinta. Muy adictivo.'],
  [leo, 'Valorant', 'abandonado', 5, 40, null],
  [leo, 'Stardew Valley', 'pendiente', null, 0, null],
  [leo, 'Celeste', 'completado', 10, 22, 'La historia sobre la ansiedad me llegó mucho.'],
];
await save(Entrada, entradas.map(([user, titulo, estado, nota, horas, resena]) => {
  const e = new Entrada(user, juegos[titulo], estado);
  Object.assign(e, { nota, horas, resena });
  return e;
}));

console.log(`Base de datos creada: ${datos.length} juegos, 3 usuarios, ${entradas.length} entradas.`);
console.log('Usuarios (contraseña 12345678): admin@gameshelf.test (admin), ana@gameshelf.test, leo@gameshelf.test');
await AppDataSource.destroy();
