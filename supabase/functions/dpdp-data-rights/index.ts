import "jsr:@supabase/functions-js/edge-runtime.d.ts";

async function readLimitedBody(req: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!req.body) return '';
  const reader = req.body.getReader(); const chunks: Uint8Array[] = []; let total = 0;
  while (true) { const { done, value } = await reader.read(); if (done) break; total += value.byteLength; if (total > maxBytes) { try { await reader.cancel(); } catch {} return null; } chunks.push(value); }
  const bytes = new Uint8Array(total); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set(["https://www.atmarekha.in","https://atmarekha.in","http://localhost:5173"]);
const USER_TABLES = [
  "profiles","bookmarks","chapter_ratings","story_chapter_ratings","comment_likes","comments","community_members","community_post_reactions",
  "dpdp_nominations","email_marketing_preferences","feature_login_users","group_chat_likes","group_chat_messages","group_chat_reactions","group_chat_reads","member_messages",
  "moderation_reports","notification_preferences","site_feedback","notification_subscriptions","payments","pdlpl_bookmarks","pdlpl_chapter_ratings","pdlpl_comment_likes",
  "pdlpl_comments","pdlpl_reading_history","push_subscriptions","reading_history","subscriptions","user_moderation","user_subscriptions"
];

// Export preference state, but never include the per-reader unsubscribe bearer token.
const USER_TABLE_SELECT_COLUMNS: Record<string, string> = {
  email_marketing_preferences: "user_id,marketing_unsubscribed,updated_at",
  notification_preferences: "user_id,preferences,updated_at",
};

// Stable primary-key ordering is required for offset-based pagination.
const USER_TABLE_ORDER_BY: Record<string, string[]> = {
  bookmarks: ["id"], chapter_ratings: ["id"], story_chapter_ratings: ["id"], comment_likes: ["id"], comments: ["id"],
  community_members: ["user_id"], community_post_reactions: ["id"], feature_login_users: ["user_id"],
  group_chat_likes: ["message_id", "user_id"], group_chat_messages: ["id"], group_chat_reactions: ["id"],
  group_chat_reads: ["id"], member_messages: ["id"], moderation_reports: ["id"],
  dpdp_nominations: ["user_id"], email_marketing_preferences: ["user_id"], notification_preferences: ["user_id"],
  site_feedback: ["id"], notification_subscriptions: ["id"], payments: ["id"],
  pdlpl_bookmarks: ["id"], pdlpl_chapter_ratings: ["id"], pdlpl_comment_likes: ["id"],
  pdlpl_comments: ["id"], pdlpl_reading_history: ["id"], push_subscriptions: ["id"],
  reading_history: ["id"], subscriptions: ["id"], user_moderation: ["user_id"], user_subscriptions: ["id"],
};

function cors(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://www.atmarekha.in",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}
function response(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
function clean(value: unknown, max: number) { return String(value ?? "").trim().slice(0, max); }

function readSupabaseServiceRoleKey() {
  const configured = Deno.env.get("SUPABASE_SECRET_KEYS") || "";
  if (configured) {
    try {
      const parsed = JSON.parse(configured);
      if (parsed?.default) return String(parsed.default).trim();
    } catch (_) {}
  }
  return (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
}

Deno.serve(async req => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return response({ error: "Method not allowed." }, 405, origin);

  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const key = readSupabaseServiceRoleKey();
    if (!url || !key) return response({ error: "Server configuration is missing." }, 500, origin);

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    if (!token) return response({ error: "Authentication required." }, 401, origin);

    const admin = createClient(url, key);
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user) return response({ error: "Authentication failed." }, 401, origin);

    const { data: rateAllowed, error: rateError } = await admin.rpc("consume_rate_limit", { p_rate_key: `dpdp-data-rights:${user.id}`, p_limit: 10, p_window_seconds: 3600 });
    if (rateError) { console.error("Data-rights rate limit check failed."); return response({ error: "Data request service is temporarily unavailable." }, 503, origin); }
    if (rateAllowed === false) return response({ error: "Too many data-rights requests. Please try again later." }, 429, origin);

    const rawBody = await readLimitedBody(req, 12 * 1024);
    if (rawBody === null) return response({ error: "Request body is too large." }, 413, origin);
    let body: any;
    try { body = JSON.parse(rawBody); } catch { return response({ error: "Invalid JSON body." }, 400, origin); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return response({ error: "Invalid request body." }, 400, origin);
    const action = body?.action || "export";
    const adminActions = ["admin-list-deletion-requests", "admin-update-deletion-request"];
    if (!["export","withdraw-consent", ...adminActions].includes(action)) {
      return response({ error: action === "delete-request"
        ? "Use the password and email verification flow in Privacy Center to request account deletion."
        : "Unknown data-rights action." }, 400, origin);
    }

    if (adminActions.includes(action)) {
      const { data: adminRow, error: adminError } = await admin
        .from("admins").select("role").eq("user_id", user.id).maybeSingle();
      if (adminError || !adminRow || !["owner", "admin"].includes(String(adminRow.role || "").trim().toLowerCase())) {
        return response({ error: "Admin access required." }, 403, origin);
      }

      if (action === "admin-list-deletion-requests") {
        const { data: requests, error } = await admin
          .from("dpdp_deletion_requests")
          .select("id,user_id,reason,status,requested_at,resolved_at,resolved_by,resolution_note,requested_period,scheduled_delete_at,recovery_until,confirmed_at,cancelled_at")
          .order("requested_at", { ascending: false })
          .limit(100);
        if (error) throw error;
        const enriched = await Promise.all((requests || []).map(async request => {
          if (!request.user_id) return { ...request, requester_email: null };
          const { data: authData } = await admin.auth.admin.getUserById(request.user_id);
          return { ...request, requester_email: authData?.user?.email || null };
        }));
        return response({ requests: enriched }, 200, origin);
      }

      const requestId = clean(body?.request_id, 80);
      const nextStatus = clean(body?.status, 20);
      const note = clean(body?.resolution_note, 1000);
      if (!requestId || !["processing", "resolved", "rejected"].includes(nextStatus)) {
        return response({ error: "A valid request ID and status are required." }, 400, origin);
      }
      if ((nextStatus === "resolved" || nextStatus === "rejected") && note.length < 10) {
        return response({ error: "Add a resolution note of at least 10 characters." }, 400, origin);
      }
      if (nextStatus === "resolved" && body?.confirmed_erasure !== true) {
        return response({ error: "Confirm that erasure was completed and legally required records were reviewed." }, 400, origin);
      }
      const { data: current, error: currentError } = await admin
        .from("dpdp_deletion_requests").select("id,status,scheduled_delete_at,recovery_until")
        .eq("id", requestId).maybeSingle();
      if (currentError) throw currentError;
      if (!current) return response({ error: "Deletion request not found." }, 404, origin);
      if (nextStatus === "processing" && (
        (current.scheduled_delete_at && new Date(current.scheduled_delete_at).getTime() > Date.now()) ||
        (current.recovery_until && new Date(current.recovery_until).getTime() > Date.now())
      )) {
        return response({ error: "This request must remain pending until its scheduled deletion date and recovery window have both passed." }, 409, origin);
      }
      if (nextStatus === "resolved" && current.scheduled_delete_at) {
        return response({ error: "Scheduled deletions can only be closed by the verified erasure processor." }, 409, origin);
      }
      const validTransition = nextStatus === "processing"
        ? current.status === "pending"
        : current.status === "processing";
      if (!validTransition) return response({ error: "This request status has already changed. Refresh the queue and try again." }, 409, origin);
      const { data: updated, error: updateError } = await admin
        .from("dpdp_deletion_requests")
        .update({
          status: nextStatus,
          resolution_note: note || null,
          resolved_at: nextStatus === "processing" ? null : new Date().toISOString(),
          resolved_by: user.id,
        })
        .eq("id", requestId)
        .select("id,user_id,reason,status,requested_at,resolved_at,resolved_by,resolution_note,requested_period,scheduled_delete_at,recovery_until,confirmed_at,cancelled_at")
        .single();
      if (updateError) throw updateError;
      return response({ request: updated }, 200, origin);
    }

    if (action === "withdraw-consent") {
      const policyVersion = clean(body?.policy_version, 80);
      if (!policyVersion) return response({ error: "Policy version is required." }, 400, origin);
      const withdrawnAt = new Date().toISOString();
      const { data, error } = await admin.from("dpdp_consent_records")
        .update({ withdrawn_at: withdrawnAt })
        .eq("user_id", user.id)
        .eq("policy_version", policyVersion)
        .is("withdrawn_at", null)
        .select("policy_version,purposes,consented_at,withdrawn_at,source")
        .maybeSingle();
      if (error) throw error;
      if (!data) return response({ error: "No active consent record was found for that policy version." }, 404, origin);
      return response({ consent: data }, 200, origin);
    }

    const output: Record<string, unknown> = {
      exported_at: new Date().toISOString(),
      service_operator: "Atma Rekha",
      processors: ["Supabase","Cloudflare","Razorpay"],
      account: {
        id: user.id,
        email: user.email || null,
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at || null,
        email_confirmed_at: user.email_confirmed_at || null,
        metadata: user.user_metadata || {},
      },
      tables: {},
      export_warnings: [],
    };
    const exportWarnings: string[] = [];

    // Export in bounded pages so accounts with more than 5,000 records are not
    // silently truncated. The extra row detects whether the hard safety cap was hit.
    const pageSize = 1000;
    const maxExportRows = 100000;
    for (const table of USER_TABLES) {
      try {
        if (table === "profiles") {
          const { data, error } = await admin.from(table).select("*").eq("id", user.id);
          if (error) exportWarnings.push(`profiles: ${error.message}`);
          else (output.tables as Record<string, unknown>)[table] = data || [];
          continue;
        }

        const exportedRows: Record<string, unknown>[] = [];
        let offset = 0;
        let exportComplete = false;
        while (offset <= maxExportRows) {
          const pageLimit = Math.min(pageSize, maxExportRows + 1 - offset);
          let query = admin.from(table).select(USER_TABLE_SELECT_COLUMNS[table] || "*").eq("user_id", user.id);
          for (const column of USER_TABLE_ORDER_BY[table] || ["user_id"]) {
            query = query.order(column, { ascending: true });
          }
          const { data, error } = await query.range(offset, offset + pageLimit - 1);
          if (error) throw error;
          const page = data || [];
          const remainingCapacity = maxExportRows - exportedRows.length;
          exportedRows.push(...page.slice(0, remainingCapacity));
          if (page.length < pageLimit) {
            exportComplete = true;
            break;
          }
          offset += page.length;
        }
        (output.tables as Record<string, unknown>)[table] = exportedRows;
        if (!exportComplete) {
          exportWarnings.push(`${table}: export reached the 100,000-row safety limit; this category may be incomplete.`);
        }
      } catch (error) {
        exportWarnings.push(`${table}: ${error instanceof Error ? error.message : "unknown retrieval error"}`);
      }
    }

    const [
      { data: consents, error: consentsError },
      { data: requests, error: requestsError },
    ] = await Promise.all([
      admin.from("dpdp_consent_records").select("policy_version,purposes,consented_at,withdrawn_at,source").eq("user_id", user.id).order("consented_at", { ascending: false }),
      admin.from("dpdp_deletion_requests").select("id,status,reason,requested_at,resolved_at").eq("user_id", user.id).order("requested_at", { ascending: false }),
    ]);

    if (consentsError) exportWarnings.push(`dpdp_consent_records: ${consentsError.message}`);
    if (requestsError) exportWarnings.push(`dpdp_deletion_requests: ${requestsError.message}`);
    output.consents = consents || [];
    output.deletion_requests = requests || [];
    (output as Record<string, unknown>).export_warnings = exportWarnings;
    output.rights = ["access","correction","erasure","withdrawal of consent where applicable","objection or restriction where applicable","portability where applicable","grievance or complaint"];
    return response(output, 200, origin);
  } catch (error) {
    console.error("Privacy data rights failed:", error);
    return response({ error: "Unable to process your data request." }, 500, origin);
  }
});
