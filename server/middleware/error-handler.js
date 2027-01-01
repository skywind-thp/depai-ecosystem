export function apiNotFoundHandler(_req, res) {
  return res.status(404).json({ error: 'API endpoint not found.' });
}

export function createErrorHandler({ logger = console } = {}) {
  return function errorHandler(error, _req, res, next) {
    logger.error('Unhandled server error:', error instanceof Error ? error.message : String(error));
    if (res.headersSent) {
      return next(error);
    }
    if (error?.type === 'entity.too.large' || error?.status === 413) {
      return res.status(413).json({ error: 'Invalid request.' });
    }
    if (error?.type === 'entity.parse.failed' || error?.status === 400 || error?.statusCode === 400) {
      return res.status(400).json({ error: 'Invalid request.' });
    }
    return res.status(500).json({ error: 'Internal server error.' });
  };
}
