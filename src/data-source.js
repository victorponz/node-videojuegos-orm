import 'reflect-metadata';
import { DataSource, QueryFailedError } from 'typeorm';
import { EntradaSchema } from './entities/Entrada.js';
import { GeneroSchema } from './entities/Genero.js';
import { JuegoSchema } from './entities/Juego.js';
import { PlataformaSchema } from './entities/Plataforma.js';
import { UserSchema } from './entities/User.js';

export const AppDataSource = new DataSource({
  type: 'better-sqlite3',
  database: 'videojuegos.sqlite',
  entities: [UserSchema, GeneroSchema, PlataformaSchema, JuegoSchema, EntradaSchema],
  synchronize: true, // solo desarrollo: crea/actualiza las tablas a partir de las entidades
  logging: false,    // ponlo a true para ver en consola el SQL que genera el ORM
});

// ¿El error es una violación de UNIQUE (p. ej. título repetido)?
export const isUniqueViolation = (e) =>
  e instanceof QueryFailedError && e.driverError?.code === 'SQLITE_CONSTRAINT_UNIQUE';
