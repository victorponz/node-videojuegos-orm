import { EntitySchema } from 'typeorm';

export const ESTADOS = ['pendiente', 'jugando', 'completado', 'abandonado'];

export class Entrada {
  constructor(user, juego, estado = 'pendiente') {
    this.user = user;
    this.juego = juego;
    this.estado = estado;
  }
}

// Una entrada de la biblioteca: "este usuario tiene este juego".
//
// Es una relación N:M entre User y Juego (un usuario tiene muchos juegos y un
// juego está en la biblioteca de muchos usuarios), pero CON DATOS PROPIOS: estado,
// nota, horas y reseña. Por eso no usamos many-to-many, sino una entidad intermedia
// con dos relaciones many-to-one. Es lo mismo que se hace en Doctrine o JPA.
//
//   user 1 ──── N entrada N ──── 1 juego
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
