export type GrapesPageSnapshot = {
  html: string;
  css: string;
};

export function isGrapesPageSnapshot(value: unknown): value is GrapesPageSnapshot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const snapshot = value as Record<string, unknown>;
  return typeof snapshot.html === 'string' && typeof snapshot.css === 'string';
}
