import { pool } from '../config/db.js';

/**
 * Busca un estado de la república por ID.
 * Devuelve { id, nombre } o null si el ID es inválido o no existe.
 */
export async function buscarEstado(estadoId) {
  const id = Number(estadoId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const { rows } = await pool.query(
    'SELECT id, nombre FROM estados WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}
