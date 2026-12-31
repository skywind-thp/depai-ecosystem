import React from 'react';

export const GrapesPageRenderer: React.FC<{ html: string; css: string }> = ({ html, css }) => (
  <iframe
    title="GrapesJS sanitized preview"
    sandbox="" referrerPolicy="no-referrer"
    srcDoc={`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:Arial,sans-serif}${css}</style></head><body>${html}</body></html>`}
    className="h-[680px] w-full border-0"
  />
);
