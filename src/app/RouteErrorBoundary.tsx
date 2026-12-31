import React, { Component } from 'react';

export class RouteErrorBoundary extends Component<
  React.PropsWithChildren,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Page rendering failed:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-start justify-center px-5 py-16">
          <p className="page-kicker">APPLICATION ERROR</p>
          <h1 className="mt-3 text-3xl font-semibold text-white">Không thể hiển thị trang</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-400">
            Đã xảy ra lỗi khi tải nội dung. Bạn có thể tải lại trang hoặc quay về trang tổng quan.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="button-primary" onClick={() => window.location.reload()}>
              Tải lại
            </button>
            <a className="button-secondary" href="#/corporate">
              Về tổng quan
            </a>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
