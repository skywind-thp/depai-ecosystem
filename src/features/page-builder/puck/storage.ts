import { PuckPageData } from './schema';

export function isPuckPageData(value: unknown): value is PuckPageData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const data = value as Record<string, unknown>;
  return Array.isArray(data.content) && data.content.length <= 300 &&
    !!data.root && typeof data.root === 'object' && !Array.isArray(data.root);
}
