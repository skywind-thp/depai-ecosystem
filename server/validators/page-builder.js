import {
  cleanString,
  HttpError,
  PAGE_BUILDER_ENGINES,
  PAGE_BUILDER_MAX_CONTENT_BYTES,
  PAGE_BUILDER_SLUG,
} from '../shared/constants.js';
import { sanitizePageCss, sanitizePageHtml } from './grapesjs-sanitizer.js';

export function normalizePageSlug(rawSlug) {
  return cleanString(rawSlug, 80).toLowerCase();
}

export function isValidPageSlug(slug) {
  return PAGE_BUILDER_SLUG.test(slug);
}

export function validatePuckData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!Array.isArray(data.content) || data.content.length > 300) return false;
  if (!data.root || typeof data.root !== 'object' || Array.isArray(data.root)) return false;

  const seen = new Set();
  const visit = (value, depth = 0) => {
    if (depth > 12) return false;
    if (value === null || typeof value === 'boolean' || typeof value === 'number') return true;
    if (typeof value === 'string') return value.length <= 12000;
    if (Array.isArray(value)) {
      return value.length <= 500 && value.every((item) => visit(item, depth + 1));
    }
    if (typeof value !== 'object') return false;
    if (seen.has(value)) return false;
    seen.add(value);

    const keys = Object.keys(value);
    if (keys.length > 100) {
      seen.delete(value);
      return false;
    }

    const valid = keys.every(
      (key) =>
        key.length <= 100 &&
        !['__proto__', 'prototype', 'constructor'].includes(key) &&
        visit(value[key], depth + 1),
    );
    seen.delete(value);
    return valid;
  };

  return visit(data);
}

export function normalizePagePayload(body) {
  const slug = normalizePageSlug(body?.slug);
  const title = cleanString(body?.title, 120);
  const engine = body?.engine;

  if (!isValidPageSlug(slug)) {
    throw new HttpError(400, 'Invalid page slug.');
  }
  if (!title) {
    throw new HttpError(400, 'Page title is required.');
  }
  if (!PAGE_BUILDER_ENGINES.has(engine)) {
    throw new HttpError(400, 'Unsupported page builder engine.');
  }

  if (engine === 'puck') {
    const data = body?.data;
    let serialized;
    try {
      serialized = JSON.stringify(data);
    } catch {
      throw new HttpError(400, 'Invalid Puck page schema.');
    }
    if (!serialized || Buffer.byteLength(serialized, 'utf8') > PAGE_BUILDER_MAX_CONTENT_BYTES) {
      throw new HttpError(400, 'Page content exceeds the 450 KB limit.');
    }
    if (!validatePuckData(data)) {
      throw new HttpError(400, 'Invalid Puck page schema.');
    }
    return { slug, title, engine, data };
  }

  const html = sanitizePageHtml(body?.html || '');
  const css = sanitizePageCss(body?.css || '');
  if (
    Buffer.byteLength(html, 'utf8') + Buffer.byteLength(css, 'utf8') >
    PAGE_BUILDER_MAX_CONTENT_BYTES
  ) {
    throw new HttpError(400, 'Page content exceeds the 450 KB limit.');
  }
  return { slug, title, engine, html, css };
}
