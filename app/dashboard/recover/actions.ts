"use server";

import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { sendDashboardLinksEmail } from "@/lib/email";
import { EMAIL_PATTERN, MAX_LENGTH } from "@/lib/validation";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// What the form shows after a failed attempt. The email comes back so the
// field keeps what the host typed; it never goes in the URL.
export type RecoverState = { error: "email"; email: string } | null;

// There are no accounts: the dashboard link is the only way in. A host who
// lost it types the email they ordered with, and every live invitation on
// that address is emailed to it. The page says the same thing whether or not
// the address has an invitation, so it can't be used to check who ordered.
export async function requestLinks(_prev: RecoverState, formData: FormData): Promise<RecoverState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email || email.length > MAX_LENGTH.email || !EMAIL_PATTERN.test(email)) {
    return { error: "email", email: email.slice(0, MAX_LENGTH.email) };
  }
  // Per connection and per address, so nobody can flood someone's inbox.
  const ip = await clientIp();
  if (!(await rateLimit("recover-ip", ip, 10, 60 * 60)) || !(await rateLimit("recover-email", email.toLowerCase(), 3, 60 * 60))) {
    redirect("/dashboard/recover?sent=1");
  }

  // Case-insensitive exact match: escape ilike's wildcards.
  const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data } = await getSupabaseAdmin()
    .from("invites")
    .select("host_names, dashboard_token")
    .ilike("owner_email", pattern)
    .eq("status", "live")
    .not("dashboard_token", "is", null)
    .order("created_at", { ascending: false })
    .limit(10);

  if (data && data.length > 0) {
    try {
      await sendDashboardLinksEmail({
        to: email,
        invites: data.map((i) => ({ hostNames: i.host_names, dashboardUrl: `${BASE_URL}/dashboard/${i.dashboard_token}` })),
      });
    } catch (err) {
      console.error("requestLinks: email failed", err);
    }
  }
  redirect("/dashboard/recover?sent=1");
}
