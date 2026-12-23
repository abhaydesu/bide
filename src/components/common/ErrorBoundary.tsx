import { Component, type ErrorInfo, type ReactNode } from 'react';
import '../../bide.css';

/** Shown instead of a blank page when something in the app breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Something broke:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="bide l-message">
        <h1>Something went wrong</h1>
        <p>Your books and notes are safe on this device. Reloading usually sorts it out.</p>
        <button type="button" className="l-btn" onClick={() => location.reload()}>Reload</button>
        <a href="/library">Go to library</a>
      </main>
    );
  }
}
