import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Authentication is required" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("SASTA_FROM_EMAIL");
    if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Supabase function secrets are not configured" }, 500);
    if (!resendKey || !fromEmail) return json({ error: "Set RESEND_API_KEY and SASTA_FROM_EMAIL before sending receipts" }, 500);

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userResult, error: userError } = await authClient.auth.getUser(token);
    if (userError || !userResult.user) return json({ error: "Invalid session" }, 401);

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("role,approval_status")
      .eq("id", userResult.user.id)
      .maybeSingle();
    if (profileError || !profile || !["admin", "super_admin"].includes(profile.role) || profile.approval_status !== "approved") {
      return json({ error: "Only an approved SASTA administrator can email official receipts" }, 403);
    }

    const body = await req.json();
    const recipientEmail = String(body.recipientEmail || "").trim();
    const receiptNo = String(body.receiptNo || "").trim();
    const donorName = String(body.donorName || "SASTA donor").trim();
    const pdfBase64 = String(body.pdfBase64 || "").trim();
    if (!recipientEmail || !receiptNo || !pdfBase64) return json({ error: "Recipient email, receipt number and PDF attachment are required" }, 400);
    if (pdfBase64.length > 8_000_000) return json({ error: "Receipt PDF attachment is too large" }, 413);

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipientEmail],
        subject: `SASTA Official Donation Receipt - ${receiptNo}`,
        html: `<div style="font-family:Arial,sans-serif;color:#172b4d;line-height:1.6"><h2 style="color:#0c2b56">SASTA Official Donation Receipt</h2><p>Dear ${donorName.replace(/[&<>"']/g, "")},</p><p>Thank you for your donation to SASTA. Your donation has been verified and approved.</p><p><strong>Receipt number:</strong> ${receiptNo}<br><strong>Amount:</strong> RM ${Number(body.amount || 0).toFixed(2)}<br><strong>Purpose:</strong> ${String(body.purpose || "Donation").replace(/[&<>"']/g, "")}</p><p>Your official receipt is attached as a PDF for your records.</p><p>Thank you,<br><strong>SASTA Secretariat</strong></p></div>`,
        attachments: [{ filename: `${receiptNo}.pdf`, content: pdfBase64 }],
      }),
    });
    const responseBody = await response.json().catch(() => ({}));
    if (!response.ok) return json({ error: responseBody.message || "Email provider rejected the receipt email" }, 502);
    return json({ ok: true, id: responseBody.id || null });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected email service error" }, 500);
  }
});
