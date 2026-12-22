import jwt from 'jsonwebtoken';

// Allows the request only if it carries a valid login cookie.
// Routes after this can use req.user.id and req.user.role.
export function requireAuth(req, res, next) {
  try {
    // Throws if the token is missing, expired, or was changed.
    const payload = jwt.verify(req.cookies.token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    req.user = { id: payload.userId, role: payload.role };
  } catch {
    return res.status(401).json({ error: 'Please log in' });
  }

  next();
}

// Allows the request only if the user has this role. Must come after requireAuth.
// Example: router.delete('/:id', requireAuth, requireRole('doctor'), handler)
export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }

    next();
  };
}
