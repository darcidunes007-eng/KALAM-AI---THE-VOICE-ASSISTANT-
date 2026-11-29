import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMsg = 'An unexpected error occurred while displaying this view.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed.error) {
        displayMsg = `Storage error (${parsed.operationType ?? 'read'}): ${parsed.error}`;
      }
    } catch {
      if (error.message) displayMsg = error.message;
    }
    return { hasError: true, message: displayMsg };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('KALAM AI ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#060608] p-6 text-[#F5F0E6]">
          <div className="kalam-glass w-full max-w-md rounded-2xl p-6 text-center">
            <h2 className="text-2xl font-semibold text-[#F2D785]">Something went wrong</h2>
            <p className="mt-3 text-sm text-[#A7A298]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975]"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
