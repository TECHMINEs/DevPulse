import React from 'react';
import { TriangleAlert } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 animate-fade-in text-center">
          <div className="max-w-md w-full glass-card p-8">
            <TriangleAlert size={48} strokeWidth={1.5} className="mx-auto mb-4 text-primary-500" aria-hidden="true" />
            <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
            <p className="text-surface-400 mb-6 text-sm">
              An unexpected error occurred. Please refresh the page or return to the dashboard.
            </p>
            <div className="flex gap-4 justify-center">
              <button onClick={() => window.location.reload()} className="btn-primary">
                Refresh Page
              </button>
              <button onClick={() => window.location.assign(import.meta.env.BASE_URL)} className="btn-secondary">
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
