/**
 * Engine-neutral page data shape shared between core-ui templates and Puck schema.
 * Keeping this type in shared/ breaks the circular dependency between
 * features/core-ui and features/page-builder/puck.
 */
export type PuckPageData = {
  content: Array<{ type: string; props: Record<string, unknown> }>;
  root: { props: Record<string, unknown> };
  [key: string]: unknown;
};
