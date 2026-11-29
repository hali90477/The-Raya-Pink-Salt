import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isFirestorePermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isFirestorePermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = error.message || 'An unexpected error occurred.';
    let isPerm = false;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed && 'error' in parsed) {
        displayMsg = `Cloud database ${parsed.operationType} error on "${parsed.path || 'unknown'}": ${parsed.error}`;
        isPerm = String(parsed.error).toLowerCase().includes('permission');
      }
    } catch {
      // Standard non-JSON error
    }
    return {
      hasError: true,
      message: displayMsg,
      isFirestorePermissionError: isPerm,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#EAD9D6] rounded-2xl p-8 space-y-4 text-center shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#BD7770]">
              THE RAYA APPLICATION NOTICE
            </div>
            <h1 className="font-serif-display text-2xl font-semibold text-[#292426]">
              {this.state.isFirestorePermissionError
                ? 'Cloud Access Verification Needed'
                : 'Something went wrong'}
            </h1>
            <p className="text-sm text-[#777174] break-words">{this.state.message}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '', isFirestorePermissionError: false })}
                className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="px-5 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-sm font-medium text-[#292426]"
              >
                Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
