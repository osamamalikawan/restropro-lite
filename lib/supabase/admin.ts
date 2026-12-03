import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { PostgrestClient } from "@supabase/postgrest-js";

/** True when this copy of the app runs on a RestroPro Server PC (its own database, no Supabase).
 *  The server supervisor sets RP_POSTGREST_URL (e.g. http://127.0.0.1:3001). On Vercel it is never set,
 *  so the cloud app behaves exactly as before. */
export const isLocalServer = () => !!process.env.RP_POSTGREST_URL;

const notOnLocal = async () => ({
  data: null,
  error: { name: "LocalServerError", message: "This action is only available in the cloud version.", status: 501 },
});

/** Local mode: the same query builder the Supabase client uses (from / rpc / schema), pointed at the
 *  PostgREST that sits in front of the local Postgres. The `auth` part is a stub: the cloud-only routes
 *  (signup, super-admin bootstrap) call it and simply get a clear "not available" error. */
function createLocalClient(url: string): SupabaseClient {
  const pg = new PostgrestClient(url, {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, cache: "no-store" }),
  });
  const stub = {
    from: pg.from.bind(pg),
    rpc: pg.rpc.bind(pg),
    schema: pg.schema.bind(pg),
    auth: {
      signInWithPassword: notOnLocal,
      admin: { createUser: notOnLocal, deleteUser: notOnLocal, listUsers: async () => ({ data: { users: [] }, error: null }) },
    },
  };
  return stub as unknown as SupabaseClient;
}

/** Service-role client. BYPASSES ROW LEVEL SECURITY — server-only, never import this into a "use client" file.
 *  Every function that uses this client is responsible for its own tenant/authorization check
 *  (see lib/auth/staff-session.ts for the PIN-session verification helper). */
export function createAdminClient(): SupabaseClient {
  const local = process.env.RP_POSTGREST_URL;
  if (local) return createLocalClient(local);
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
