import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const s = process.env.STAFF_SESSION_SECRET;
  return NextResponse.json({
    hasSecret: !!s,
    secretLength: s?.length ?? 0,
    vercelEnv: process.env.VERCEL_ENV,
    deploymentId: process.env.VERCEL_DEPLOYMENT_ID,
    url: process.env.VERCEL_URL,
    hasServiceRole: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}