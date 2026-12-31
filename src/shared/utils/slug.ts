export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(value: string): boolean {
  return SLUG_PATTERN.test(value);
}

export function getHashQueryParam(hash: string, key: string): string {
  const queryPart = hash.split('?')[1] || '';
  return new URLSearchParams(queryPart).get(key) || '';
}
