export const SERVICE_NAME = 'depai-ecosystem';
export const SERVICE_VERSION = '5.1.0';

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const NODE_ID_REGEX = /^[a-zA-Z0-9._-]{1,80}$/;

export const PAGE_BUILDER_MAX_BYTES = 1024 * 1024;
export const PAGE_BUILDER_MAX_CONTENT_BYTES = 450 * 1024;
export const PAGE_BUILDER_MAX_DOCUMENT_BYTES = 950 * 1024;
export const PAGE_BUILDER_ENGINES = new Set(['puck', 'grapesjs']);
export const PAGE_BUILDER_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const PAGE_BUILDER_TAGS = [
  'main', 'section', 'article', 'header', 'footer', 'nav', 'div', 'span', 'p', 'h1', 'h2', 'h3', 'h4',
  'ul', 'ol', 'li', 'a', 'button', 'strong', 'em', 'b', 'i', 'small', 'blockquote', 'figure', 'figcaption',
  'img', 'picture', 'source', 'video', 'br', 'hr',
];

export const PAGE_BUILDER_ATTRIBUTES = {
  '*': ['class', 'id', 'title', 'role', 'aria-label', 'data-section', 'style'],
  a: ['href', 'target', 'rel'],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  source: ['src', 'type', 'media'],
  video: ['src', 'controls', 'poster', 'muted', 'loop'],
  button: ['type', 'disabled'],
};

export const PAGE_BUILDER_STYLE_PROPERTIES = [
  'color', 'background-color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height',
  'text-align', 'text-decoration', 'letter-spacing', 'text-transform', 'margin', 'margin-top', 'margin-right',
  'margin-bottom', 'margin-left', 'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'display', 'flex', 'flex-direction', 'flex-wrap', 'align-items', 'align-content', 'justify-content', 'gap',
  'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'width', 'min-width', 'max-width',
  'height', 'min-height', 'max-height', 'box-sizing', 'border', 'border-radius', 'border-width', 'border-style',
  'border-color', 'box-shadow', 'opacity', 'overflow', 'object-fit', 'position', 'top', 'right', 'bottom', 'left',
  'transform', 'transition',
];

export const RATE_LIMIT_COLLECTION = '_api_rate_limits';
export const CONTACT_COLLECTION = 'contact_inquiries';
export const PARTNER_REQUESTS_COLLECTION = 'partner_requests';
export const PAGE_BUILDER_COLLECTION = 'page_builder_pages';

export function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
  }
}
