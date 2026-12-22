interface ISignalSource {
  once(event: string, listener: () => void): unknown;
  removeListener(event: string, listener: () => void): unknown;
}

interface IShutdownOptions {
  signals?: ISignalSource;
  exit?: (code: number) => void;
  report?: (message: string, error?: unknown) => void;
  timeoutMs?: number;
}

// Register only in the executable entry point, never in the server factory.
export const registerShutdown = (stop: () => Promise<void>, options: IShutdownOptions = {}): (() => void) => {
  const signals = options.signals ?? process;
  const exit = options.exit ?? ((code) => process.exit(code));
  const report = options.report ?? ((message, error) => console.error(message, error));
  const dispose = () => {
    signals.removeListener('SIGTERM', shutdown);
    signals.removeListener('SIGINT', shutdown);
  };
  const shutdown = () => {
    dispose();
    const deadline = setTimeout(() => {
      report('Account shutdown timed out');
      exit(1);
    }, options.timeoutMs ?? 10000);
    void Promise.resolve()
      .then(stop)
      .then(
        () => {
          clearTimeout(deadline);
          exit(0);
        },
        (error) => {
          clearTimeout(deadline);
          report('Account shutdown failed', error);
          exit(1);
        },
      );
  };
  signals.once('SIGTERM', shutdown);
  signals.once('SIGINT', shutdown);
  return dispose;
};
