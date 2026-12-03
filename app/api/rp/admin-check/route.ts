import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPin } from "@/lib/auth/pin";

export const dynamic = "force-dynamic";

// Used by the RestroPro client app before it lets someone change which server it connects to: only an administrator's PIN
// opens that. After 5 wrong PINs from one address, that address is locked out for 15 minutes.
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const fails = new Map<string, { n: number; until: number }>();

export async function POST(req: Request) {
  const slug = process.env.RP_LOCAL_SLUG;
  if (!slug) return NextResponse.json({ error: "Not available." }, { status: 404 });

  const who = (req.headers.get("cf-connecting-ip") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "lan");
  const f = fails.get(who);
  if (f && f.until > Date.now()) return NextResponse.json({ error: "Too many wrong PINs. Try again in 15 minutes." }, { status: 429 });

  let pin = "";
  try { pin = String((await req.json())?.pin ?? ""); } catch { /* handled below */ }
  if (!/^\d{4}$/.test(pin)) return NextResponse.json({ error: "Enter the 4-digit administrator PIN." }, { status: 400 });

  const admin = createAdminClient();
  const { data: rest } = await admin.from("restaurants").select("id").eq("slug", slug).maybeSingle();
  if (!rest) return NextResponse.json({ error: "Restaurant not found." }, { status: 404 });
  const { data: admins } = await admin.from("employees").select("pin_hash").eq("restaurant_id", rest.id).eq("role", "admin").eq("status", "active");
  for (const a of admins ?? []) {
    if (a.pin_hash && (await verifyPin(pin, a.pin_hash))) {
      fails.delete(who);
      return NextResponse.json({ ok: true });
    }
  }
  const n = (f?.n ?? 0) + 1;
  fails.set(who, n >= MAX_FAILS ? { n: 0, until: Date.now() + LOCK_MS } : { n, until: 0 });
  return NextResponse.json({ error: "Wrong administrator PIN." }, { status: 401 });
}
