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

const SAFE_MEDIA_PRELUDE_PATTERN = /^@media\s+[a-zA-Z0-9\s(),.:-]+$/;

function sanitizeStyleRule(rawSelector, rawDeclarations) {
  const selector = rawSelector.trim();
  if (!selector || selector.length > 300 || !SAFE_SELECTOR_PATTERN.test(selector)) {
    return null;
  }

  const declarations = [];
  for (const declaration of rawDeclarations.split(';')) {
    const colon = declaration.indexOf(':');
    if (colon < 1) continue;
    const property = declaration.slice(0, colon).trim().toLowerCase();
    const value = declaration.slice(colon + 1).trim();
    if (!ALLOWED_CSS_PROPERTIES.has(property) || !value || value.length > 160) continue;
    if (UNSAFE_CSS_VALUE_PATTERN.test(value)) continue;
    if (!SAFE_CSS_VALUE_PATTERN.test(value)) continue;
    declarations.push(`${property}:${value}`);
  }

  return declarations.length ? `${selector}{${declarations.join(';')}}` : null;
}

function findMatchingBrace(input, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < input.length; i += 1) {
    if (input[i] === '{') depth += 1;
    else if (input[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function sanitizeFlatRules(cssBlock) {
  const rules = [];
  let cursor = 0;

  while (cursor < cssBlock.length) {
    const openIndex = cssBlock.indexOf('{', cursor);
    if (openIndex === -1) break;
    const closeIndex = findMatchingBrace(cssBlock, openIndex);
    if (closeIndex === -1) break;

    const prelude = cssBlock.slice(cursor, openIndex).trim();
    const body = cssBlock.slice(openIndex + 1, closeIndex);
    cursor = closeIndex + 1;

    if (!prelude || prelude.startsWith('@') || body.includes('{') || body.includes('}')) {
      continue;
    }

    const sanitizedRule = sanitizeStyleRule(prelude, body);
    if (sanitizedRule) rules.push(sanitizedRule);
  }

  return rules;
}

export function sanitizePageCss(input) {
  const css = String(input || '')
    .slice(0, PAGE_BUILDER_MAX_BYTES)
    .replace(/\/\*[\s\S]*?\*\//g, '');

  if (PROHIBITED_CSS_PATTERN.test(css)) {
    throw new HttpError(400, 'CSS contains a prohibited construct.');
  }

  const rules = [];
  let cursor = 0;

  while (cursor < css.length) {
    const openIndex = css.indexOf('{', cursor);
    if (openIndex === -1) break;
    const closeIndex = findMatchingBrace(css, openIndex);
    if (closeIndex === -1) break;

    const prelude = css.slice(cursor, openIndex).trim();
    const body = css.slice(openIndex + 1, closeIndex);
    cursor = closeIndex + 1;

    if (!prelude) continue;

    if (prelude.startsWith('@')) {
      if (
        prelude.length <= 200 &&
        SAFE_MEDIA_PRELUDE_PATTERN.test(prelude) &&
        !UNSAFE_CSS_VALUE_PATTERN.test(prelude.slice(1))
      ) {
        const innerRules = sanitizeFlatRules(body);
        if (innerRules.length) {
          rules.push(`${prelude.replace(/\s+/g, ' ')}{${innerRules.join('')}}`);
        }
      }
      continue;
    }

    if (body.includes('{') || body.includes('}')) continue;

    const sanitizedRule = sanitizeStyleRule(prelude, body);
    if (sanitizedRule) {
      rules.push(sanitizedRule);
    }
  }

  return rules.join('\n');
}
