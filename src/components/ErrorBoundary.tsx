import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080808] text-[#F4F0E8] flex flex-col items-center justify-center p-8 text-center">
          <h1 className="font-display text-4xl tracking-widest">RYVEX</h1>
          <p className="mt-4 text-sm text-[#B9B9B9] max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 px-6 py-3 bg-[#F4F0E8] text-[#080808] text-xs font-semibold uppercase tracking-widest"
          >
            Reload Storefront
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
