import sanitizeHtml from 'sanitize-html';
import {
  HttpError,
  PAGE_BUILDER_ATTRIBUTES,
  PAGE_BUILDER_MAX_BYTES,
  PAGE_BUILDER_STYLE_PROPERTIES,
  PAGE_BUILDER_TAGS,
} from '../shared/constants.js';

const INLINE_STYLE_RULES = {
  color: [/^(?!.*(?:url|expression|javascript|@)).{1,100}$/i],
  'background-color': [/^(?!.*(?:url|expression|javascript|@)).{1,100}$/i],
  'font-size': [/^(?:[0-9.]+(?:px|rem|em|%|vw))$/i],
  'font-weight': [/^(?:normal|bold|[1-9]00)$/i],
  'text-align': [/^(?:left|right|center|justify)$/i],
  margin: [/^[0-9 .%a-z-]{1,80}$/i],
  padding: [/^[0-9 .%a-z-]{1,80}$/i],
  display: [/^(?:block|inline|inline-block|flex|grid|none)$/i],
  gap: [/^[0-9 .%a-z-]{1,40}$/i],
  width: [/^[0-9 .%a-z-]{1,40}$/i],
  'max-width': [/^[0-9 .%a-z-]{1,40}$/i],
  border: [/^(?!.*(?:url|expression|javascript|@)).{1,100}$/i],
  'border-radius': [/^[0-9 .%a-z-]{1,40}$/i],
};

const ALLOWED_INLINE_STYLES = Object.fromEntries(
  PAGE_BUILDER_TAGS.map((tag) => [tag, INLINE_STYLE_RULES]),
);

const ALLOWED_CSS_PROPERTIES = new Set(PAGE_BUILDER_STYLE_PROPERTIES);
const PROHIBITED_CSS_PATTERN =
  /@import|@charset|@namespace|expression\s*\(|javascript:|vbscript:|behavior\s*:|-moz-binding|url\s*\(/i;
const CSS_RULE_PATTERN = /([^{}]+)\{([^{}]*)\}/g;
const SAFE_SELECTOR_PATTERN = /^[.#a-zA-Z0-9_\s,:>+~*\[\]="'-]+$/;
const UNSAFE_CSS_VALUE_PATTERN = /[<>\\]|url|expression|javascript|vbscript|@|!important/i;
const SAFE_CSS_VALUE_PATTERN = /^[a-zA-Z0-9#(),.%\s_-]+$/;

export function sanitizePageHtml(input) {
  return sanitizeHtml(String(input || ''), {
    allowedTags: PAGE_BUILDER_TAGS,
    allowedAttributes: PAGE_BUILDER_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    enforceHtmlBoundary: true,
    allowedStyles: ALLOWED_INLINE_STYLES,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          ...(attribs.target === '_blank' ? { rel: 'noopener noreferrer' } : {}),
        },
      }),
    },
  });
}

export function sanitizePageCss(input) {
  const css = String(input || '')
    .slice(0, PAGE_BUILDER_MAX_BYTES)
    .replace(/\/\*[\s\S]*?\*\//g, '');

  if (PROHIBITED_CSS_PATTERN.test(css)) {
    throw new HttpError(400, 'CSS contains a prohibited construct.');
  }

  const rules = [];
  let match;
  CSS_RULE_PATTERN.lastIndex = 0;

  while ((match = CSS_RULE_PATTERN.exec(css)) !== null) {
    const selector = match[1].trim();
    if (!selector || selector.length > 300 || !SAFE_SELECTOR_PATTERN.test(selector)) {
      continue;
    }

    const declarations = [];
    for (const declaration of match[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const value = declaration.slice(colon + 1).trim();
      if (!ALLOWED_CSS_PROPERTIES.has(property) || !value || value.length > 160) continue;
      if (UNSAFE_CSS_VALUE_PATTERN.test(value)) continue;
      if (!SAFE_CSS_VALUE_PATTERN.test(value)) continue;
      declarations.push(`${property}:${value}`);
    }

    if (declarations.length) {
      rules.push(`${selector}{${declarations.join(';')}}`);
    }
  }

  return rules.join('\n');
}
