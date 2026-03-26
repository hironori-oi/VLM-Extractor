/**
 * CSRF protection utilities.
 *
 * Next.js App Router automatically handles CSRF for Server Actions
 * by checking the Origin header. For custom API routes, we verify
 * that the request Origin matches the allowed origins.
 *
 * This module provides an additional CSRF verification layer
 * for API routes that mutate data (POST, PUT, PATCH, DELETE).
 */

/**
 * Verify that the request origin matches the expected origin.
 * Returns true if the request is safe (same-origin or safe method).
 */
export function verifyCsrf(request: Request): {
  valid: boolean;
  reason?: string;
} {
  const method = request.method.toUpperCase();

  // Safe methods don't need CSRF protection
  if (["GET", "HEAD", "OPTIONS"].includes(method)) {
    return { valid: true };
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  // If no origin header (e.g., same-origin requests from some clients),
  // check the referer as fallback
  if (!origin) {
    const referer = request.headers.get("referer");
    if (!referer) {
      // No origin or referer: could be a server-to-server request or curl.
      // In production, you may want to reject these.
      // For now, allow (API keys provide authentication).
      return { valid: true };
    }

    try {
      const refererUrl = new URL(referer);
      if (host && refererUrl.host === host) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Referer host mismatch: ${refererUrl.host} !== ${host}`,
      };
    } catch {
      return { valid: false, reason: "Invalid referer header" };
    }
  }

  // Verify origin matches host
  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) {
      return { valid: true };
    }

    // Also allow configured allowed origins (e.g., for preview deployments)
    const allowedOrigins = getAllowedOrigins();
    if (allowedOrigins.includes(origin)) {
      return { valid: true };
    }

    return {
      valid: false,
      reason: `Origin mismatch: ${origin} not allowed for host ${host}`,
    };
  } catch {
    return { valid: false, reason: "Invalid origin header" };
  }
}

/**
 * Get the list of allowed origins from environment configuration.
 */
function getAllowedOrigins(): string[] {
  const origins: string[] = [];

  // The app's own URL
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    origins.push(appUrl);
  }

  // Additional allowed origins (comma-separated)
  const additional = process.env.ALLOWED_ORIGINS;
  if (additional) {
    origins.push(
      ...additional.split(",").map((o) => o.trim()).filter(Boolean)
    );
  }

  return origins;
}
