import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** On a RestroPro Server PC there is exactly one restaurant, so devices skip the owner login and go straight to the staff
 *  picker. The login page asks this route which restaurant that is. On the cloud (no RP_LOCAL_SLUG) it answers 404. */
export async function GET() {
  const slug = process.env.RP_LOCAL_SLUG;
  if (!slug) return NextResponse.json({ error: "not a local server" }, { status: 404 });
  const { data } = await createAdminClient().from("restaurants").select("slug, name").eq("slug", slug).maybeSingle();
  if (!data) return NextResponse.json({ error: "restaurant not found" }, { status: 404 });
  return NextResponse.json({ slug: data.slug, name: data.name });
}
