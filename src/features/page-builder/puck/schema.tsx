export type PuckPageData = { content: Array<{ type: string; props: Record<string, unknown> }>; root: { props: Record<string, unknown> }; [key: string]: unknown };

export const defaultPuckData: PuckPageData = {
  content: [
    { type: 'Hero', props: { id: 'Hero-1', title: 'Build the DePAI experience', body: 'Compose responsive React pages from reusable, governed components.', cta: 'Explore the ecosystem' } },
    { type: 'Feature', props: { id: 'Feature-1', title: 'Component-driven design', body: 'Use consistent sections and content blocks across the DePAI website.' } },
  ],
  root: { props: { title: 'DePAI page draft' } },
};

export const puckConfig = {
  components: {
    Hero: {
      label: 'Hero section',
      defaultProps: { title: 'Page headline', body: 'Describe this section.', cta: 'Learn more' },
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        body: { type: 'textarea' as const, label: 'Mô tả' },
        cta: { type: 'text' as const, label: 'Nhãn nút' },
      },
      render: ({ title, body, cta }: { title: string; body: string; cta: string }) => (
        <section className="rounded-2xl border border-teal-300/20 bg-slate-900 px-8 py-14 text-center text-white">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-teal-300">DePAI Ecosystem</p>
          <h1 className="text-3xl font-bold sm:text-5xl">{title}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-300">{body}</p>
          {cta && <span className="mt-7 inline-flex rounded-lg bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950">{cta}</span>}
        </section>
      ),
    },
    Feature: {
      label: 'Feature card',
      defaultProps: { title: 'Feature title', body: 'Describe this feature.' },
      fields: {
        title: { type: 'text' as const, label: 'Tiêu đề' },
        body: { type: 'textarea' as const, label: 'Nội dung' },
      },
      render: ({ title, body }: { title: string; body: string }) => (
        <article className="rounded-xl border border-white/10 bg-slate-900 p-6 text-white">
          <h2 className="text-lg font-semibold text-teal-200">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">{body}</p>
        </article>
      ),
    },
  },
};
