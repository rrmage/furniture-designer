import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  variant?: 'page' | 'panel' | 'silent';
  title?: string;
  description?: string;
  retryLabel?: string;
  resetKey?: string | number | boolean | null;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught an error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const {
      variant = 'panel',
      title = 'Something went wrong',
      description = 'This view encountered an unexpected error. Your project data is safe.',
      retryLabel = 'Try again',
    } = this.props;

    if (variant === 'silent') {
      return null;
    }

    if (variant === 'page') {
      return (
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-50 p-6 text-slate-900">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-base font-semibold text-slate-900">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{description}</p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-600 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{retryLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <span>Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full min-h-[240px] w-full items-center justify-center bg-slate-100 p-4 text-slate-900">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
          {this.state.errorMessage && (
            <p className="mt-2.5 rounded-md bg-slate-100 px-2.5 py-1.5 font-mono text-[10.5px] text-slate-600 break-words">
              {this.state.errorMessage}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReset}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{retryLabel}</span>
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
