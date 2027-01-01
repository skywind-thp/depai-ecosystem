import { Router } from 'express';
import { HttpError } from '../shared/constants.js';
import {
  isValidPageSlug,
  normalizePagePayload,
  normalizePageSlug,
} from '../validators/page-builder.js';

export function createPageBuilderRouter({
  pageBuilderService,
  pageBuilderAdmin,
  rateLimit,
  logger = console,
}) {
  const router = Router();

  router.get('/api/page-builder/pages', rateLimit({ max: 60 }), pageBuilderAdmin, async (_req, res) => {
    try {
      const pages = await pageBuilderService.listPages();
      return res.set('Cache-Control', 'no-store').json({ pages });
    } catch (error) {
      logger.error(
        'Page Builder list failed:',
        error instanceof Error ? error.message : String(error),
      );
      return res.status(500).json({ error: 'Unable to load pages.' });
    }
  });

  router.get(
    '/api/page-builder/pages/:slug',
    rateLimit({ max: 60 }),
    pageBuilderAdmin,
    async (req, res) => {
      const slug = normalizePageSlug(req.params.slug);
      if (!isValidPageSlug(slug)) {
        return res.status(400).json({ error: 'Invalid page slug.' });
      }
      try {
        const page = await pageBuilderService.getPage(slug);
        if (!page) {
          return res.status(404).json({ error: 'Page not found.' });
        }
        return res.set('Cache-Control', 'no-store').json({ page });
      } catch (error) {
        logger.error(
          'Page Builder read failed:',
          error instanceof Error ? error.message : String(error),
        );
        return res.status(500).json({ error: 'Unable to load page.' });
      }
    },
  );

  router.post('/api/page-builder/preview', rateLimit({ max: 30 }), pageBuilderAdmin, async (req, res) => {
    try {
      const normalized = normalizePagePayload(req.body);
      if (normalized.engine !== 'grapesjs') {
        return res.status(400).json({ error: 'Server preview is only required for GrapesJS pages.' });
      }
      return res.set('Cache-Control', 'no-store').json({
        html: normalized.html,
        css: normalized.css,
      });
    } catch (error) {
      const message = error instanceof HttpError ? error.message : 'Invalid page content.';
      return res.status(400).json({ error: message });
    }
  });

  router.post(
    '/api/page-builder/pages/:slug/save',
    rateLimit({ max: 30 }),
    pageBuilderAdmin,
    async (req, res) => {
      const slug = normalizePageSlug(req.params.slug);
      if (!isValidPageSlug(slug)) {
        return res.status(400).json({ error: 'Invalid page slug.' });
      }
      try {
        const payload = normalizePagePayload({ ...req.body, slug });
        const saved = await pageBuilderService.saveDraft(payload, req.adminUser);
        return res.status(200).set('Cache-Control', 'no-store').json({ ok: true, slug, ...saved });
      } catch (error) {
        if (error instanceof HttpError) {
          return res.status(error.statusCode).json({ error: error.message });
        }
        logger.error(
          'Page Builder save failed:',
          error instanceof Error ? error.message : String(error),
        );
        return res.status(500).json({ error: 'Unable to save page.' });
      }
    },
  );

  router.post(
    '/api/page-builder/pages/:slug/publish',
    rateLimit({ max: 15 }),
    pageBuilderAdmin,
    async (req, res) => {
      const slug = normalizePageSlug(req.params.slug);
      if (!isValidPageSlug(slug)) {
        return res.status(400).json({ error: 'Invalid page slug.' });
      }
      try {
        const payload = normalizePagePayload({ ...req.body, slug });
        const result = await pageBuilderService.publishPage(payload, req.adminUser);
        return res
          .set('Cache-Control', 'no-store')
          .json({ ok: true, slug, status: 'published', ...result });
      } catch (error) {
        if (error instanceof HttpError) {
          return res.status(error.statusCode).json({ error: error.message });
        }
        logger.error(
          'Page Builder publish failed:',
          error instanceof Error ? error.message : String(error),
        );
        return res.status(500).json({ error: 'Unable to publish page.' });
      }
    },
  );

  router.get(
    '/api/page-builder/pages/:slug/versions',
    rateLimit({ max: 60 }),
    pageBuilderAdmin,
    async (req, res) => {
      const slug = normalizePageSlug(req.params.slug);
      if (!isValidPageSlug(slug)) {
        return res.status(400).json({ error: 'Invalid page slug.' });
      }
      try {
        const versions = await pageBuilderService.listVersions(slug);
        return res.set('Cache-Control', 'no-store').json({ versions });
      } catch (error) {
        logger.error(
          'Page Builder version history failed:',
          error instanceof Error ? error.message : String(error),
        );
        return res.status(500).json({ error: 'Unable to load version history.' });
      }
    },
  );

  router.post(
    '/api/page-builder/pages/:slug/restore/:version',
    rateLimit({ max: 15 }),
    pageBuilderAdmin,
    async (req, res) => {
      const slug = normalizePageSlug(req.params.slug);
      const version = Number(req.params.version);
      if (!isValidPageSlug(slug) || !Number.isInteger(version) || version < 1) {
        return res.status(400).json({ error: 'Invalid page or version.' });
      }
      try {
        const result = await pageBuilderService.restoreVersion(slug, version, req.adminUser);
        return res.json({ ok: true, slug, ...result });
      } catch (error) {
        if (error instanceof HttpError) {
          return res.status(error.statusCode).json({ error: error.message });
        }
        logger.error(
          'Page Builder restore failed:',
          error instanceof Error ? error.message : String(error),
        );
        return res.status(500).json({ error: 'Unable to restore version.' });
      }
    },
  );

  return router;
}
