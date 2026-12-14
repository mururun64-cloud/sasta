import { createClient } from "@supabase/supabase-js";

export function adminDb() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Server Supabase environment variables are missing.");
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function json(res, status, body) {
  return res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").send(JSON.stringify(body));
}

export function bearerToken(req) {
  const value = req.headers.authorization || "";
  return value.startsWith("Bearer ") ? value.slice(7) : null;
}

export async function requireSuperAdmin(req) {
  const token = bearerToken(req);
  if (!token) return { error: "Authentication required.", status: 401 };
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) return { error: "Server Supabase configuration is incomplete.", status: 500 };
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) return { error: "Invalid or expired session.", status: 401 };
  const db = adminDb();
  const { data: profile, error: profileError } = await db.from("profiles").select("id,role,approval_status").eq("id", user.id).maybeSingle();
  if (profileError) return { error: profileError.message, status: 500 };
  if (profile?.role !== "super_admin" || profile?.approval_status !== "approved") return { error: "Only an approved Super Admin can perform this action.", status: 403 };
  return { user, db };
}
