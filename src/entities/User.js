import { EntitySchema } from 'typeorm';

export const ROLES = ['user', 'admin'];

export class User {
  constructor(name, email, passwordHash, role = 'user') {
    this.name = name;
    this.email = email;
    this.passwordHash = passwordHash;
    this.role = role;
  }

  // Versión segura para sesiones y vistas: nunca exponemos el hash
  toPublic() {
    return { id: this.id, name: this.name, email: this.email, role: this.role };
  }
}

export const UserSchema = new EntitySchema({
  name: 'User',
  target: User,
  tableName: 'user',
  columns: {
    id:           { type: 'integer', primary: true, generated: true },
    name:         { type: 'varchar', length: 100 },
    email:        { type: 'varchar', unique: true },
    passwordHash: { type: 'varchar', name: 'password_hash', select: false }, // no se carga salvo que se pida
    // 'admin' gestiona el catálogo (juegos, géneros, plataformas); 'user' solo su biblioteca
    role:         { type: 'varchar', length: 10, default: 'user' },
    createdAt:    { type: 'datetime', name: 'created_at', createDate: true },
  },
  relations: {
    // Inversa de Entrada.user: las entradas de la biblioteca de este usuario
    entradas: { type: 'one-to-many', target: 'Entrada', inverseSide: 'user' },
  },
});
