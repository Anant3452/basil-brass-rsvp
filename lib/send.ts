import type { Email } from "./types.ts";

/**
 * Sends the outbox through Resend.
 *
 * Environment variables (set in Vercel, never in the repo):
 *  - RESEND_API_KEY   required to send at all. Without it nothing is sent and the API reports delivery "not_configured".
 *  - RESEND_FROM      optional sender, default "Basil & Brass Events <onboarding@resend.dev>".
 *  - DEV_REROUTE_TO   optional. When set, EVERY email goes to this address instead of its real recipient,
 *                     and the original recipient is written at the top of the body.
 *
 * The sandbox sender (onboarding@resend.dev) only delivers to the email address that owns the Resend account.
 */

export interface Delivery {
  status: "not_configured" | "sent" | "partial" | "failed";
  provider: "resend";
  rerouted_to: string | null;
  sent: number;
  failed: number;
  errors: string[];
}

const API = "https://api.resend.com/emails/batch";
const CHUNK = 100; // Resend batch limit per request

export async function deliver(emails: Email[]): Promise<Delivery> {
  const key = process.env.RESEND_API_KEY;
  const reroute = process.env.DEV_REROUTE_TO?.trim() || null;
  const base: Delivery = { status: "not_configured", provider: "resend", rerouted_to: reroute, sent: 0, failed: 0, errors: [] };
  if (!key || emails.length === 0) return base;

  const from = process.env.RESEND_FROM?.trim() || "Basil & Brass Events <onboarding@resend.dev>";
  const payload = emails.map((e) => {
    if (!reroute) return { from, to: [e.to], subject: e.subject, text: e.body };
    const note = `[Test reroute - original recipient: ${e.to}]\n\n`;
    return { from, to: [reroute], subject: e.subject, text: note + e.body };
  });

  for (let i = 0; i < payload.length; i += CHUNK) {
    const batch = payload.slice(i, i + CHUNK);
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(batch),
      });
      const json = (await res.json().catch(() => ({}))) as { data?: unknown[]; errors?: { message?: string }[]; message?: string; name?: string };
      if (!res.ok) {
        base.failed += batch.length;
        base.errors.push(`HTTP ${res.status}: ${json.message || json.name || "request failed"}`);
        continue;
      }
      const errs = Array.isArray(json.errors) ? json.errors : [];
      base.failed += errs.length;
      base.sent += batch.length - errs.length;
      for (const e of errs) base.errors.push(e.message || "delivery error");
    } catch (err) {
      base.failed += batch.length;
      base.errors.push(err instanceof Error ? err.message : "network error");
    }
  }

  base.status = base.failed === 0 ? "sent" : base.sent === 0 ? "failed" : "partial";
  return base;
}
