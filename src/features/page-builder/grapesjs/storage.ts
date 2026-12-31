import type { Editor as GrapesEditor } from 'grapesjs';
import { GrapesPageSnapshot } from './schema';

export function exportGrapesProject(editor: GrapesEditor): GrapesPageSnapshot {
  return {
    data: editor.getProjectData() as Record<string, unknown>,
    html: editor.getHtml(),
    css: editor.getCss(),
  };
}
