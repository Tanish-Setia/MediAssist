const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Access denied. Token malformed.' });
  }
  if (!process.env.JWT_SECRET) {
      return res.status(500).json({
    error: 'Server authentication configuration error.'
  });
    }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    // Normalize role in user token object
    if (req.user.role === 'user') {
      req.user.role = 'patient';
    }
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const currentRole = req.user.role === 'user' ? 'patient' : req.user.role;
    const isAllowed = allowedRoles.some(r => {
      if (r === 'patient' && (currentRole === 'patient' || currentRole === 'user')) return true;
      return currentRole === r;
    });

    if (!isAllowed) {
      return res.status(403).json({ error: `Access forbidden: Requires one of [${allowedRoles.join(', ')}] role.` });
    }
    next();
  };
};

authMiddleware.requireRole = requireRole;
authMiddleware.authMiddleware = authMiddleware;

module.exports = authMiddleware;

