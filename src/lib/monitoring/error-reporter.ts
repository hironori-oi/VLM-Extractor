/**
 * Centralized error reporting utility.
 * Provides a consistent interface for error logging and reporting.
 *
 * In production, this can be extended to send errors to external services
 * (Sentry, Vercel Error Tracking, etc.) by replacing the reporter functions.
 */

export type ErrorSeverity = "info" | "warning" | "error" | "fatal";

export interface ErrorContext {
  /** Where the error occurred (e.g., "api/extract", "batch-executor") */
  source: string;
  /** User ID if available */
  userId?: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** Error severity level */
  severity?: ErrorSeverity;
}

interface ErrorReport {
  message: string;
  stack?: string;
  source: string;
  severity: ErrorSeverity;
  timestamp: string;
  userId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Format an error into a structured report.
 */
function createReport(
  error: unknown,
  context: ErrorContext
): ErrorReport {
  const message =
    error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  return {
    message,
    stack,
    source: context.source,
    severity: context.severity ?? "error",
    timestamp: new Date().toISOString(),
    userId: context.userId,
    metadata: context.metadata,
  };
}

/**
 * Report an error with structured context.
 * This is the main entry point for error reporting.
 *
 * @example
 * ```ts
 * try {
 *   await riskyOperation();
 * } catch (error) {
 *   reportError(error, {
 *     source: "api/extract",
 *     userId: user.id,
 *     metadata: { schemaId, documentId },
 *   });
 * }
 * ```
 */
export function reportError(error: unknown, context: ErrorContext): void {
  const report = createReport(error, context);

  // Log to console with structured format
  const logFn =
    report.severity === "fatal" || report.severity === "error"
      ? console.error
      : report.severity === "warning"
      ? console.warn
      : console.info;

  logFn(
    `[${report.severity.toUpperCase()}] [${report.source}] ${report.message}`,
    {
      timestamp: report.timestamp,
      userId: report.userId,
      metadata: report.metadata,
      ...(report.stack && { stack: report.stack }),
    }
  );

  // In production, send to external error tracking service
  // e.g., Sentry.captureException(error, { extra: report });
  // For now, we rely on Vercel's built-in log aggregation.
}

/**
 * Report a warning (non-critical issue).
 */
export function reportWarning(
  message: string,
  context: Omit<ErrorContext, "severity">
): void {
  reportError(new Error(message), { ...context, severity: "warning" });
}

/**
 * Report an informational event.
 */
export function reportInfo(
  message: string,
  context: Omit<ErrorContext, "severity">
): void {
  reportError(new Error(message), { ...context, severity: "info" });
}

/**
 * Create a scoped reporter that automatically includes the source.
 *
 * @example
 * ```ts
 * const report = createScopedReporter("batch-executor");
 * report.error(error, { userId: user.id });
 * report.warning("Slow query detected", { metadata: { duration } });
 * ```
 */
export function createScopedReporter(source: string) {
  return {
    error: (error: unknown, context?: Omit<ErrorContext, "source">) =>
      reportError(error, { ...context, source }),
    warning: (message: string, context?: Omit<ErrorContext, "source" | "severity">) =>
      reportWarning(message, { ...context, source }),
    info: (message: string, context?: Omit<ErrorContext, "source" | "severity">) =>
      reportInfo(message, { ...context, source }),
  };
}
