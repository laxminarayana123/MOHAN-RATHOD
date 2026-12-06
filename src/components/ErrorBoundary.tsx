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
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed && typeof parsed.error === 'string') {
        readable = `${parsed.operationType?.toUpperCase() || 'DATA'} ERROR: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: 'var(--bg, #0a0a0a)',
            color: 'var(--text, #e8e8e8)',
            fontFamily: 'var(--font-mono, monospace)'
          }}
        >
          <div
            style={{
              maxWidth: '520px',
              width: '100%',
              border: '1px dotted var(--border-strong, #3a3a3a)',
              backgroundColor: 'var(--surface, #111111)',
              padding: '24px'
            }}
          >
            <p style={{ fontSize: '0.75rem', color: 'var(--accent, #c6ff3d)', marginBottom: '8px' }}>
              [ SYSTEM NOTICE ]
            </p>
            <h1 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '12px' }}>
              Something interrupted this workspace view
            </h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted, #8e8e8e)', marginBottom: '18px' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                border: '1px dotted var(--accent, #c6ff3d)',
                color: 'var(--accent, #c6ff3d)',
                padding: '8px 16px',
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              [ RELOAD WORKSPACE ]
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
