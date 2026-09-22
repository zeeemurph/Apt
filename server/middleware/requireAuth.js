const jwt = require('jsonwebtoken');

// Checks the "Authorization: Bearer <token>" header and puts { id, role } on req.auth
function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Please sign in' });
  }
  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Your session has expired. Please sign in again' });
  }
}

module.exports = requireAuth;
