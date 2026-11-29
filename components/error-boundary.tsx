'use client';

/**
 * Error Boundary Component
 *
 * Catches React errors and displays a fallback UI
 * Prevents entire app from crashing due to component errors
 */

import React, { Component, ReactNode } from 'react';
import { Notice } from './notice';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Error Boundary caught an error:', error, errorInfo);

    // Call optional error handler
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // In production, you might want to log to an error reporting service
    if (process.env.NODE_ENV === 'production') {
      // Example: logErrorToService(error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback UI
      return (
        <Notice
          mood="sad"
          title="Something went wrong"
          text="Reload the page to try again."
          detail={process.env.NODE_ENV === 'development' ? this.state.error?.stack : null}
          action={<button onClick={() => window.location.reload()} className="btn btn-primary">Reload page</button>}
        />
      );
    }

    return this.props.children;
  }
}

/**
 * Lesson-specific Error Boundary
 * Provides a more contextual error message for lesson rendering errors
 */
interface LessonErrorBoundaryProps {
  children: ReactNode;
  lessonId?: string;
  onError?: (error: Error) => void;
}

export function LessonErrorBoundary({ children, lessonId, onError }: LessonErrorBoundaryProps) {
  const fallback = (
    <Notice
      mood="sad"
      title="This lesson will not open"
      text="It may be damaged or in a format Spark cannot read."
      detail={lessonId ? `Lesson ID: ${lessonId}` : null}
      action={<button onClick={() => window.location.reload()} className="btn btn-primary">Try again</button>}
    />
  );

  return (
    <ErrorBoundary fallback={fallback} onError={onError}>
      {children}
    </ErrorBoundary>
  );
}
