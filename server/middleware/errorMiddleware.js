/**
 * 404 Not Found handler (Express 5 compatible — mounted via app.use without wildcards).
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

/**
 * Central Express error handler returning the standard JSON error shape.
 * Never leaks stack traces in responses.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = Number.isInteger(err?.statusCode)
    ? err.statusCode
    : Number.isInteger(err?.status)
      ? err.status
      : 500;

  const isServerError = statusCode >= 500;
  const code = err?.code && typeof err.code === 'string'
    ? err.code
    : statusCode === 404
      ? 'NOT_FOUND'
      : statusCode === 400
        ? 'BAD_REQUEST'
        : 'INTERNAL_ERROR';

  const message = isServerError
    ? 'Internal server error'
    : err?.message || 'Request failed';

  if (isServerError) {
    console.error(
      `[Server Error] ${req.method} ${req.path} ${err?.name || 'Error'}: ${err?.message || 'Unknown error'}`
    );
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
    },
  });
}
