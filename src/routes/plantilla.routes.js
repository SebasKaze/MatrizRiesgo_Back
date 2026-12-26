import { Router } from 'express';
import { pool } from '../config/db.js';
import { verificarToken } from '../middleware/verificarToken.js';
import { soloAdmin } from '../middleware/soloAdmin.js';

const router = Router();

function validarPlantilla(body = {}) {
  const nombre = String(body.nombre || '').trim();
  const descripcion = String(body.descripcion || '').trim() || null;

  if (!nombre) {
    return { error: 'El nombre de la plantilla es obligatorio' };
  }
  if (nombre.length > 255) {
    return { error: 'El nombre no puede exceder 255 caracteres' };
  }
  if (!Array.isArray(body.datos)) {
    return { error: 'El arreglo datos con los riesgos es obligatorio' };
  }
  return { nombre, descripcion, datos: JSON.stringify(body.datos) };
}

// 1. GET /api/plantillas - Listado sin los riesgos (cualquier usuario con sesión)
router.get('/plantillas', verificarToken, async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         id,
         nombre,
         descripcion,
         jsonb_array_length(datos) AS total_riesgos,
         fecha_creacion,
         fecha_actualizacion
       FROM plantilla
       ORDER BY nombre ASC, id ASC;`
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error('Error al obtener plantillas:', error);
    return res.status(500).json({ error: 'Error al obtener las plantillas' });
  }
});

// 2. GET /api/plantillas/:id - Plantilla con sus riesgos (cualquier usuario con sesión)
router.get('/plantillas/:id', verificarToken, async (req, res) => {
  const plantillaId = Number(req.params.id);
  if (!Number.isInteger(plantillaId) || plantillaId <= 0) {
    return res.status(400).json({ error: 'ID de plantilla inválido' });
  }
  try {
    const { rows } = await pool.query('SELECT * FROM plantilla WHERE id = $1;', [
      plantillaId,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Plantilla no encontrada' });
    }
    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error('Error al obtener plantilla:', error);
    return res.status(500).json({ error: 'Error al obtener la plantilla' });
  }
});

// 3. POST /api/plantillas - Crear plantilla (Admin)
router.post('/plantillas', verificarToken, soloAdmin, async (req, res) => {
  const plantilla = validarPlantilla(req.body);
  if (plantilla.error) {
    return res.status(400).json({ error: plantilla.error });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO plantilla (nombre, descripcion, datos)
       VALUES ($1, $2, $3::jsonb)
       RETURNING id, nombre, descripcion, fecha_creacion, fecha_actualizacion;`,
      [plantilla.nombre, plantilla.descripcion, plantilla.datos]
    );
    return res.status(201).json({
      mensaje: 'Plantilla registrada exitosamente',
      plantilla: rows[0],
    });
  } catch (error) {
    console.error('Error al crear plantilla:', error);
    return res.status(500).json({ error: 'Error al registrar la plantilla' });
  }
});

// 4. PUT /api/plantillas/:id - Editar plantilla (Admin)
router.put('/plantillas/:id', verificarToken, soloAdmin, async (req, res) => {
  const plantillaId = Number(req.params.id);
  if (!Number.isInteger(plantillaId) || plantillaId <= 0) {
    return res.status(400).json({ error: 'ID de plantilla inválido' });
  }
  const plantilla = validarPlantilla(req.body);
  if (plantilla.error) {
    return res.status(400).json({ error: plantilla.error });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE plantilla
       SET nombre = $1,
           descripcion = $2,
           datos = $3::jsonb,
           fecha_actualizacion = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING id, nombre, descripcion, fecha_creacion, fecha_actualizacion;`,
      [plantilla.nombre, plantilla.descripcion, plantilla.datos, plantillaId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Plantilla no encontrada' });
    }
    return res.status(200).json({
      mensaje: 'Plantilla actualizada exitosamente',
      plantilla: rows[0],
    });
  } catch (error) {
    console.error('Error al actualizar plantilla:', error);
    return res.status(500).json({ error: 'Error al actualizar la plantilla' });
  }
});

// 5. DELETE /api/plantillas/:id - Eliminar plantilla (Admin)
// Las matrices creadas a partir de ella conservan su propia copia de los riesgos.
router.delete('/plantillas/:id', verificarToken, soloAdmin, async (req, res) => {
  const plantillaId = Number(req.params.id);
  if (!Number.isInteger(plantillaId) || plantillaId <= 0) {
    return res.status(400).json({ error: 'ID de plantilla inválido' });
  }
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM plantilla WHERE id = $1;',
      [plantillaId]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Plantilla no encontrada' });
    }
    return res.status(200).json({
      mensaje: 'Plantilla eliminada correctamente',
      id: plantillaId,
    });
  } catch (error) {
    console.error('Error al eliminar plantilla:', error);
    return res.status(500).json({ error: 'Error al eliminar la plantilla' });
  }
});

export default router;
