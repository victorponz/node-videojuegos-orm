import { EntitySchema } from 'typeorm';

export class Genero {
  constructor(nombre) {
    this.nombre = nombre;
  }
}

// Lado "1" de la relación 1:N Genero -> Juego (como Pais -> Provincia en la agenda).
// La clave ajena genero_id vive en la tabla juego.
export const GeneroSchema = new EntitySchema({
  name: 'Genero',
  target: Genero,
  tableName: 'genero',
  columns: {
    id:     { type: 'integer', primary: true, generated: true },
    nombre: { type: 'varchar', length: 50, unique: true },
  },
  relations: {
    juegos: { type: 'one-to-many', target: 'Juego', inverseSide: 'genero' },
  },
});
