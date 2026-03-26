import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  version: string;
  checks: {
    database: { status: "ok" | "error"; latencyMs?: number; error?: string };
    environment: { status: "ok" | "error"; missing?: string[] };
  };
}

/**
 * GET /api/health
 * Health check endpoint for monitoring and load balancers.
 * Returns database connectivity status and environment validation.
 */
export async function GET(): Promise<NextResponse<HealthStatus>> {
  const timestamp = new Date().toISOString();
  const version = process.env.npm_package_version ?? "0.1.0";

  // Check required environment variables
  const requiredEnvVars = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ];
  const missingEnvVars = requiredEnvVars.filter(
    (key) => !process.env[key]
  );

  const envCheck: HealthStatus["checks"]["environment"] =
    missingEnvVars.length > 0
      ? { status: "error", missing: missingEnvVars }
      : { status: "ok" };

  // Check database connectivity
  let dbCheck: HealthStatus["checks"]["database"];
  try {
    const start = performance.now();
    const supabase = await createClient();
    const { error } = await supabase
      .from("extraction_schemas")
      .select("id")
      .limit(1);
    const latencyMs = Math.round(performance.now() - start);

    if (error) {
      dbCheck = { status: "error", latencyMs, error: error.message };
    } else {
      dbCheck = { status: "ok", latencyMs };
    }
  } catch (error) {
    dbCheck = {
      status: "error",
      error: error instanceof Error ? error.message : "Unknown database error",
    };
  }

  // Determine overall status
  const allOk = dbCheck.status === "ok" && envCheck.status === "ok";
  const anyError = dbCheck.status === "error" || envCheck.status === "error";

  const status: HealthStatus = {
    status: allOk ? "healthy" : anyError ? "unhealthy" : "degraded",
    timestamp,
    version,
    checks: {
      database: dbCheck,
      environment: envCheck,
    },
  };

  return NextResponse.json(status, {
    status: allOk ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
