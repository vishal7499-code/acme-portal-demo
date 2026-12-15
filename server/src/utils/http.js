// Small helpers shared by all routes

// Wraps an async route so errors go to the error handler
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Throw an error with an HTTP status: throw fail(400, 'Message')
export const fail = (status, message) => Object.assign(new Error(message), { status });

export const MOBILE = /^[6-9]\d{9}$/;

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors)[0].message });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id' });
  if (err.code === 11000) return res.status(409).json({ message: 'This record already exists' });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Server error' });
}
