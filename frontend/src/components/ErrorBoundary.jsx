import React from 'react';
import './ErrorBoundary.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error Boundary caught an error:', error, errorInfo);
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = '/dashboard';
  };

  render() {
    if (this.state.hasError) {
      // Rendered outside the router, so it uses the public layout without PublicHeader's links.
      return (
        <div className="public-page">
          <main className="public-main">
            <div className="public-card error-boundary-card">
              <h1>Something went wrong</h1>
              <p className="error-boundary-text">
                The page hit an unexpected error. Your data is safe; reload the page or return to the dashboard.
              </p>

              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="error-details">
                  <summary>Error details (development only)</summary>
                  <pre className="error-stack">
                    {this.state.error.toString()}
                    {this.state.errorInfo && this.state.errorInfo.componentStack}
                  </pre>
                </details>
              )}

              <div className="error-actions">
                <button onClick={this.handleReset} className="btn-primary">
                  Return to Dashboard
                </button>
                <button onClick={() => window.location.reload()} className="btn-secondary">
                  Reload Page
                </button>
              </div>
            </div>
          </main>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
