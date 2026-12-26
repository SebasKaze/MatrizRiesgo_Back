import { Router } from 'express';
import { pool } from '../config/db.js';
import { verificarToken } from '../middleware/verificarToken.js';
import { soloAdmin } from '../middleware/soloAdmin.js';
import { buscarEstado } from '../utils/estados.js';

const router = Router();

/**
 * Valida el cuerpo { estado_id, area, contexto }.
 * Devuelve { error } o { estado, area, contexto } ya limpios.
 */
async function validarContexto(body = {}) {
  const area = String(body.area || '').trim();
  const contexto = String(body.contexto || '').trim();

  if (!body.estado_id || !area || !contexto) {
    return {
      error: 'Todos los campos (estado, área y contexto) son obligatorios',
    };
  }
  if (area.length > 150) {
    return { error: 'El área no puede exceder 150 caracteres' };
  }
  const estado = await buscarEstado(body.estado_id);
  if (!estado) {
    return { error: 'El estado de la república seleccionado no existe' };
  }
  return { estado, area, contexto };
}

// 1. GET /api/contextos?estado_id=1 - Consultar contextos (todos o de un estado)
router.get('/contextos', verificarToken, async (req, res) => {
  const { estado_id } = req.query;
  if (estado_id && !Number.isInteger(Number(estado_id))) {
    return res.status(400).json({ error: 'estado_id inválido' });
  }
  try {
    const { rows } = await pool.query(
      `SELECT
         c.id,
         c.estado_id,
         es.nombre AS estado_nombre,
         c.area,
         c.contexto,
         c.fecha_creacion,
         c.fecha_actualizacion
       FROM contexto_estado c
       INNER JOIN estados es ON es.id = c.estado_id
       WHERE ($1::int IS NULL OR c.estado_id = $1)
       ORDER BY es.nombre ASC, c.area ASC, c.id ASC;`,
      [estado_id ? Number(estado_id) : null]
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener contextos:', error);
    return res.status(500).json({ error: 'Error al obtener los contextos' });
  }
});

// 2. POST /api/contextos - Crear contexto (Admin)
router.post('/contextos', verificarToken, soloAdmin, async (req, res) => {
  try {
    const datos = await validarContexto(req.body);
    if (datos.error) return res.status(400).json({ error: datos.error });

    const { rows } = await pool.query(
      `INSERT INTO contexto_estado (estado_id, area, contexto)
       VALUES ($1, $2, $3)
       RETURNING *;`,
      [datos.estado.id, datos.area, datos.contexto]
    );
    return res.status(201).json({
      mensaje: 'Contexto registrado exitosamente',
      contexto: { ...rows[0], estado_nombre: datos.estado.nombre },
    });
  } catch (error) {
    console.error('Error al crear contexto:', error);
    return res.status(500).json({ error: 'Error al registrar el contexto' });
  }
});

// 3. PUT /api/contextos/:id - Editar contexto (Admin)
router.put('/contextos/:id', verificarToken, soloAdmin, async (req, res) => {
  const contextoId = Number(req.params.id);
  if (!Number.isInteger(contextoId) || contextoId <= 0) {
    return res.status(400).json({ error: 'ID de contexto inválido' });
  }
  try {
    const datos = await validarContexto(req.body);
    if (datos.error) return res.status(400).json({ error: datos.error });

    const { rows } = await pool.query(
      `UPDATE contexto_estado
       SET estado_id = $1,
           area = $2,
           contexto = $3,
           fecha_actualizacion = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *;`,
      [datos.estado.id, datos.area, datos.contexto, contextoId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Contexto no encontrado' });
    }
    return res.status(200).json({
      mensaje: 'Contexto actualizado exitosamente',
      contexto: { ...rows[0], estado_nombre: datos.estado.nombre },
    });
  } catch (error) {
    console.error('Error al actualizar contexto:', error);
    return res.status(500).json({ error: 'Error al actualizar el contexto' });
  }
});

// 4. DELETE /api/contextos/:id - Eliminar contexto (Admin)
router.delete('/contextos/:id', verificarToken, soloAdmin, async (req, res) => {
  const contextoId = Number(req.params.id);
  if (!Number.isInteger(contextoId) || contextoId <= 0) {
    return res.status(400).json({ error: 'ID de contexto inválido' });
  }
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM contexto_estado WHERE id = $1;',
      [contextoId]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Contexto no encontrado' });
    }
    return res.status(200).json({
      mensaje: 'Contexto eliminado correctamente',
      id: contextoId,
    });
  } catch (error) {
    console.error('Error al eliminar contexto:', error);
    return res.status(500).json({ error: 'Error al eliminar el contexto' });
  }
});

export default router;
