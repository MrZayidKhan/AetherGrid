import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

export function getSupabase() {
  return createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

export async function upsertUser(supabase, walletAddress) {
  const wallet = walletAddress.toLowerCase();
  const { error } = await supabase
    .from("users")
    .upsert({ wallet_address: wallet }, { onConflict: "wallet_address" });
  if (error) throw error;
}

export async function getSubmissionByHash(supabase, submissionHash) {
  const { data, error } = await supabase
    .from("submissions")
    .select("*")
    .eq("submission_hash", submissionHash)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertSubmission(supabase, payload) {
  const { error } = await supabase
    .from("submissions")
    .upsert(payload, { onConflict: "submission_hash" });
  if (error) throw error;
}
