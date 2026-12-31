import type { Editor as GrapesEditor } from 'grapesjs';

export type GrapesPageSnapshot = { html: string; css: string };

export function exportGrapesProject(editor: GrapesEditor): GrapesPageSnapshot {
  return {
    html: editor.getHtml(),
    css: editor.getCss(),
  };
}
