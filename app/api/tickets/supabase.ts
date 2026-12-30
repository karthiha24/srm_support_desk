import { createClient } from "@supabase/supabase-js";

export const TICKET_COLUMNS =
  "id, title, description, status, priority, assigned_to";

export const USER_COLUMNS = "id, name";

export const REPLY_COLUMNS = "id, ticket_id, body, created_at";

export const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export function createSupabaseServerClient() {
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variables.",
    );
  }

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
