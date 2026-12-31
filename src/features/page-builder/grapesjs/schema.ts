export type GrapesProjectData = Record<string, unknown>;

export type GrapesPageSnapshot = {
  data: GrapesProjectData;
  html: string;
  css: string;
};

export function isGrapesProjectData(value: unknown): value is GrapesProjectData {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
