import { Component, type ErrorInfo, type ReactNode } from 'react'

import { ErrorFallback } from './ErrorFallback'

type Props = {
  children: ReactNode
  /** Custom fallback; receives the error and a reset function. */
  fallback?: (props: { error: unknown; reset: () => void }) => ReactNode
  /** Change to reset (e.g. location.pathname). */
  resetKey?: unknown
}
type State = { error: unknown; hasError: boolean }

/**
 * Catches render errors in a subtree and shows a retry UI.
 * The app shell wraps every route's content in one (keyed by pathname).
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, hasError: false }

  static getDerivedStateFromError(error: unknown): State {
    return { error, hasError: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  componentDidUpdate(prev: Props) {
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) this.reset()
  }

  reset = () => this.setState({ error: null, hasError: false })

  render() {
    if (this.state.hasError) {
      return this.props.fallback ? (
        this.props.fallback({ error: this.state.error, reset: this.reset })
      ) : (
        <ErrorFallback error={this.state.error} onRetry={this.reset} />
      )
    }
    return this.props.children
  }
}
