export const DEFAULT_GRAPES_HTML =
  '<main class="depa-landing"><section class="depa-hero"><p>DEPAI ECOSYSTEM</p><h1>Build your next experience</h1><p>Drag blocks into the canvas and customize the layout.</p><a href="#features">Explore</a></section><section id="features"><h2>Composable pages</h2><p>Create HTML and CSS layouts for campaign and landing pages.</p></section></main>';

export const DEFAULT_GRAPES_CSS =
  '.depa-landing{font-family:Arial,sans-serif;color:#e2e8f0;background:#07111d;padding:48px}.depa-hero{max-width:900px;margin:0 auto;padding:64px 24px;text-align:center}.depa-hero h1{font-size:42px;color:#fff}.depa-hero p{line-height:1.7}.depa-hero a{display:inline-block;margin-top:18px;padding:12px 20px;background:#69d9c4;color:#06201d;text-decoration:none;border-radius:8px}#features{max-width:900px;margin:0 auto;padding:32px;border:1px solid #294052;border-radius:16px}';

export const GRAPES_CUSTOM_BLOCKS = [
  {
    id: 'depa-section',
    label: 'DePAI section',
    category: 'DePAI',
    content:
      '<section style="padding:32px;background:#102235;color:#e2e8f0"><h2>New section</h2><p>Add your content here.</p></section>',
  },
  {
    id: 'depa-button',
    label: 'CTA button',
    category: 'DePAI',
    content:
      '<a href="#" style="display:inline-block;padding:12px 18px;background:#69d9c4;color:#06201d;border-radius:8px;text-decoration:none">Call to action</a>',
  },
] as const;
