/**
 * Global error handler mapping Mongoose and application errors to structured JSON without stack traces.
 */
function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: errors.join('; '),
      errors,
    });
  }

  if (err.code === 11000) {
    const duplicateFields = err.keyValue ? Object.keys(err.keyValue).join(', ') : 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${duplicateFields}: record already exists`,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'ID'} format`,
    });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode >= 500 ? 'Internal server error' : err.message || 'Request failed';

  if (statusCode >= 500) {
    console.error('[ERROR]', err.message);
  }

  return res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = errorHandler;
