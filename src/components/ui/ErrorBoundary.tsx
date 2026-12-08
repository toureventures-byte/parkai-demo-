import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./Button";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Capte les erreurs de rendu React et affiche un ecran de repli propre
 * sans exposer de message ou trace technique brute (TR-134).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("ParkGrid UI error boundary caught:", error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleBackToDashboard = () => {
    this.setState({ hasError: false });
    window.location.assign("/app");
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900 px-6 py-12 text-slate-100">
        <div className="w-full max-w-md rounded-xl border border-white/[0.08] bg-navy-800/70 p-6 shadow-card">
          <img src="/parkgrid-logo.png" alt="ParkGrid" className="mb-6 h-7 w-auto" />
          <p className="text-xs font-medium uppercase tracking-wider text-rose-300">
            Application Error
          </p>
          <h1 className="mt-2 text-lg font-semibold text-white">
            Something went wrong while displaying this view
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            An unexpected display issue interrupted this screen. Reload the page or return to the dashboard to continue.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button onClick={this.handleReload}>
              Reload page
            </Button>
            <Button variant="secondary" onClick={this.handleBackToDashboard}>
              Back to dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
