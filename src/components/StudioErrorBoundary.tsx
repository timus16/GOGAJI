import { Component, type ReactNode, type ErrorInfo } from "react";

export interface StudioErrorBoundaryProps {
  fallback?: ReactNode;
  onReset?: () => void;
  children: ReactNode;
}

interface StudioErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class StudioErrorBoundary extends Component<StudioErrorBoundaryProps, StudioErrorBoundaryState> {
  constructor(props: StudioErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): StudioErrorBoundaryState {
    return { hasError: true, error, errorInfo: null as unknown as ErrorInfo };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[StudioErrorBoundary] Caught error in studio component:", error, errorInfo);
    this.setState({ errorInfo });
  }

  reset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="panel p-6 text-center" role="alert">
          <p className="text-sm text-mute">The studio encountered an error.</p>
          <button type="button" onClick={this.reset} className="btn btn-primary mt-4">
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
