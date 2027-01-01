import type { Editor as GrapesEditor } from 'grapesjs';

import type { GrapesPageSnapshot } from './schema';

export function exportGrapesProject(editor: GrapesEditor): GrapesPageSnapshot {
  return {
    html: editor.getHtml(),
    css: editor.getCss() ?? '',
  };
}
