import { NextResponse } from "next/server";
import { requireDevice } from "@/lib/auth/require-device";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Check-in from the RestroPro client app (every ~8 s, even on the login screen) and from the Windows/Android apps (device
 *  token). On a RestroPro Server PC it lists the device in the server's device list and answers with the subscription state and
 *  whether the administrator blocked this device. On the cloud (no RP_SUPERVISOR_URL) it does nothing. */
export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* an empty check-in is fine */ }

  const hasToken = (req.headers.get("authorization") ?? "").toLowerCase().startsWith("bearer ");
  let id: string;
  let name: string;
  if (hasToken) {
    const auth = await requireDevice(req);
    if (!auth.ok) return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
    const { data: d } = await createAdminClient().from("devices").select("device_name, device_no").eq("id", auth.device.deviceId).maybeSingle();
    const platform = body.platform === "android" ? "Android" : "Windows";
    id = `dev-${auth.device.deviceId}`;
    name = (d?.device_name || `${platform} device${d?.device_no ? " " + d.device_no : ""}`).toString().slice(0, 80);
  } else {
    id = String(body.id ?? "");
    if (!/^client-[a-z0-9._-]{4,60}$/i.test(id)) return NextResponse.json({ error: "bad device id" }, { status: 400 });
    name = String(body.name ?? "Unknown PC").slice(0, 80);
  }

  const supervisor = process.env.RP_SUPERVISOR_URL;
  if (!supervisor) return NextResponse.json({ ok: true, server: "", blocked: false, licence: { allowed: true }, isAdmin: false });

  const cf = req.headers.get("cf-connecting-ip");
  const xf = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  try {
    const r = await fetch(`${supervisor}/internal/heartbeat`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-rp-key": process.env.RP_INTERNAL_KEY ?? "" },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
      body: JSON.stringify({
        id, name, kind: hasToken ? "device" : "client", version: String(body.version ?? "").slice(0, 40),
        via: cf || req.headers.get("cf-ray") ? "remote" : "lan", ip: cf || xf,
      }),
    });
    const j = await r.json();
    if (hasToken && j?.blocked) return NextResponse.json({ error: "This device was blocked by the administrator.", code: "device_blocked" }, { status: 403 });
    return NextResponse.json({ ...j, isAdmin: false });
  } catch {
    return NextResponse.json({ ok: true, server: "", blocked: false, licence: { allowed: true }, isAdmin: false });   // never lock people out because the supervisor was slow
  }
}
