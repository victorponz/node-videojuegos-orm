import { EntitySchema } from 'typeorm';

export class Juego {
  constructor(titulo) {
    this.titulo = titulo;
  }
}

// Juego participa en tres relaciones:
//  - N:1 con Genero      (muchos juegos son de un género)            -> columna genero_id
//  - N:M con Plataforma  (un juego sale en varias plataformas y
//                         una plataforma tiene muchos juegos)        -> tabla juego_plataforma
//  - 1:N con Entrada     (un juego está en la biblioteca de muchos usuarios)
export const JuegoSchema = new EntitySchema({
  name: 'Juego',
  target: Juego,
  tableName: 'juego',
  columns: {
    id:          { type: 'integer', primary: true, generated: true },
    titulo:      { type: 'varchar', length: 150, unique: true },
    anio:        { type: 'integer', nullable: true },     // año de lanzamiento
    descripcion: { type: 'text', nullable: true },
    portada:     { type: 'varchar', nullable: true },     // nombre del fichero en public/uploads
  },
  relations: {
    genero: {
      type: 'many-to-one',
      target: 'Genero',
      inverseSide: 'juegos',
      joinColumn: { name: 'genero_id' },
      nullable: true,
      onDelete: 'RESTRICT', // no se puede borrar un género con juegos
    },
    // Lado PROPIETARIO de la N:M: aquí se describe la tabla intermedia.
    //   juego_plataforma (juego_id, plataforma_id)
    plataformas: {
      type: 'many-to-many',
      target: 'Plataforma',
      inverseSide: 'juegos',
      joinTable: {
        name: 'juego_plataforma',
        joinColumn: { name: 'juego_id' },
        inverseJoinColumn: { name: 'plataforma_id' },
      },
    },
    entradas: { type: 'one-to-many', target: 'Entrada', inverseSide: 'juego' },
  },
});
