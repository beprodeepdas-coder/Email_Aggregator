import { Component, ErrorInfo, ReactNode } from "react";
// import styles from "./ErrorBoundary.module.scss";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  resetError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, resetError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true, resetError: false };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // You can also log the error to an error reporting service
    this.setState((prev) => ({ ...prev, error, errorInfo, resetError: true }));
  }
  componentDidUpdate(prevProps: Props, prevState: State) {
    // Check if the error state has changed and attempt to reset the error
    if (prevState.resetError !== this.state.resetError && this.state.resetError) {
      this.setState({ hasError: false, resetError: false });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <main
        // className={styles["error-boundary"]}
        >
          <h1>Sorry</h1>
          <h3>Something went wrong</h3>
          <h5>This is a fault on our side. We will try to fix this soon. Untill then you can —</h5>
          <ul>
            <li>
              go back to <a href="/dashboard">dashboard</a>
            </li>
            <li>
              send us a <a href="/feedback">feedback</a>
            </li>
          </ul>
          {import.meta.env.DEV ? (
            <section
            // className={styles["stack-trace"]}
            >
              <pre>{this.state.errorInfo?.componentStack}</pre>
            </section>
          ) : null}
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
