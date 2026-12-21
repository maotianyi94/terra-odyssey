import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error || '未知渲染错误'),
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[TerraOdyssey] Uncaught UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="webgl-fallback-overlay" role="alert">
        <div className="hud-glass webgl-fallback-card">
          <h2>寰宇旅人 · 画面暂时中断</h2>
          <p>三维渲染或界面状态遇到异常，请刷新页面重新进入当前目的地。</p>
          {this.state.message && (
            <pre className="webgl-fallback-detail">{this.state.message}</pre>
          )}
          <button
            type="button"
            className="hud-btn primary"
            onClick={() => window.location.reload()}
          >
            刷新恢复漫游
          </button>
        </div>
      </div>
    );
  }
}
