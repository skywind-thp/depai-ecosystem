import { Router } from 'express';
import { isValidPageSlug, normalizePageSlug } from '../validators/page-builder.js';

export function createPublicPagesRouter({
  adminDb,
  pageBuilderService,
  rateLimit,
  logger = console,
}) {
  const router = Router();

  router.get('/api/public/pages/:slug', rateLimit({ max: 60 }), async (req, res) => {
    const slug = normalizePageSlug(req.params.slug);
    if (!isValidPageSlug(slug)) {
      return res.status(400).json({ error: 'Invalid page slug.' });
    }
    if (!adminDb) {
      return res.status(503).json({ error: 'Page service is unavailable.' });
    }
    try {
      const page = await pageBuilderService.getPublishedPage(slug);
      if (!page) {
        return res.status(404).json({ error: 'Published page not found.' });
      }
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return res.json({ page });
    } catch (error) {
      logger.error(
        'Published page read failed:',
        error instanceof Error ? error.message : String(error),
      );
      return res.status(500).json({ error: 'Unable to load published page.' });
    }
  });

  return router;
}
