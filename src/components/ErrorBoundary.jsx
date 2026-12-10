import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Top-level React Error Boundary so unexpected render errors degrade gracefully
 * with a clean recovery action instead of crashing the entire viewport.
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('MedMesh ErrorBoundary caught render error:', error, info?.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.assign('/app/dashboard');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F3F6FC] px-4 py-12">
          <div className="mm-card max-w-md space-y-4 p-8 text-center shadow-elevated">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-bold text-navy-900">Something went wrong</h1>
            <p className="text-sm text-slate-600">
              MedMesh encountered an unexpected display error. Your inventory data is safe.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mm-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Return to Dashboard</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
