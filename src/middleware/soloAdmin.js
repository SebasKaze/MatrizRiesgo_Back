export const esAdmin = (user) => {
  const rol = String(user?.rol || '').trim().toLowerCase();
  return rol === 'admin' || rol === 'administrador';
};

// Debe usarse después de verificarToken, que es quien llena req.user
export const soloAdmin = (req, res, next) => {
  if (!esAdmin(req.user)) {
    return res.status(403).json({
      error: 'Esta acción es exclusiva para administradores.',
    });
  }
  next();
};

export default soloAdmin;
