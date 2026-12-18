import { EntitySchema } from 'typeorm';

export class Plataforma {
  constructor(nombre) {
    this.nombre = nombre;
  }
}

// Lado inverso de la relación N:M Juego <-> Plataforma.
// No tiene joinTable: la tabla intermedia la define Juego (el lado propietario).
export const PlataformaSchema = new EntitySchema({
  name: 'Plataforma',
  target: Plataforma,
  tableName: 'plataforma',
  columns: {
    id:     { type: 'integer', primary: true, generated: true },
    nombre: { type: 'varchar', length: 50, unique: true },
  },
  relations: {
    juegos: { type: 'many-to-many', target: 'Juego', inverseSide: 'plataformas' },
  },
});
