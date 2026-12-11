import { NextResponse } from "next/server";
import { readWorkbook, type RawRoster } from "@/lib/roster.ts";
import { failure, runFromRaw, type RunResult } from "@/lib/run.ts";
import type { RosterIssue } from "@/lib/types.ts";
import { deliver, type Delivery } from "@/lib/send.ts";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: CORS });
const bad = (code: string, message: string, status = 400) =>
  reply({ ok: false, error: code, message, errors: [{ code, message }], warnings: [], host_notification: null, emails: [], guests_emailed: 0 }, status);
// Sends the outbox through Resend when RESEND_API_KEY is set, then returns the result with a delivery report.
async function done(r: RunResult) {
  const delivery: Delivery = await deliver(r.emails);
  return reply({ ...r, delivery }, r.ok ? 200 : 400);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  return reply({
    name: "Basil & Brass RSVP headcount API",
    usage: "POST an .xlsx roster (template format) to this endpoint.",
    accepts: [
      "multipart/form-data with the .xlsx in any file field (e.g. 'file'); optional 'replies' field = JSON array of {guest_id, minutes_after_start, reply}",
      "raw body with Content-Type application/vnd.openxmlformats-officedocument.spreadsheetml.sheet (or application/octet-stream)",
      "application/json: {guests:[{guest_id,name,email,vip}], event:{event_id,event_name,venue_capacity,host_email,reminder_gap_minutes,rsvp_window_minutes}, replies?:[...]}",
    ],
    sheets: {
      Guests: ["guest_id", "name", "email", "vip"],
      Event: ["event_id", "event_name", "venue_capacity", "host_email", "reminder_gap_minutes", "rsvp_window_minutes"],
      "Replies (optional)": ["guest_id", "minutes_after_start", "reply"],
    },
    returns: "JSON. ok=true -> final_headcount (subject/body/lines), escalations, emails (full outbox), guests, summary. ok=false (HTTP 400) -> errors[] and the host_notification email; no guest emails are sent.",
  });
}

function parseReplies(v: unknown): RawRoster["replies"] | undefined {
  if (v == null || v === "") return undefined;
  try {
    const arr = typeof v === "string" ? JSON.parse(v) : v;
    return Array.isArray(arr) ? arr : undefined;
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
  try {
    const ct = (req.headers.get("content-type") || "").toLowerCase();

    if (ct.includes("multipart/form-data")) {
      let form: FormData;
      try {
        form = await req.formData();
      } catch {
        return bad("BAD_UPLOAD", "The upload could not be read. Send the .xlsx file as multipart/form-data.");
      }
      let file: File | null = null;
      for (const [, v] of form.entries()) if (typeof v === "object" && v !== null && "arrayBuffer" in v) { file = v as File; break; }
      if (!file || file.size === 0) return bad("NO_FILE", "No file was uploaded. Attach the guest list as an .xlsx file.");
      const raw = await readWorkbook(Buffer.from(await file.arrayBuffer()));
      if ("code" in raw) return reply(failure([raw as RosterIssue], [], null), 400);
      const override = parseReplies(form.get("replies"));
      if (override) (raw as RawRoster).replies = override;
      return await done(await runFromRaw(raw as RawRoster));
    }

    if (ct.includes("application/json")) {
      let body: Record<string, unknown>;
      try {
        body = await req.json();
      } catch {
        return bad("BAD_JSON", "The request body is not valid JSON.");
      }
      if (!body || typeof body !== "object") return bad("BAD_JSON", "The request body must be a JSON object.");
      const b = body as { guests?: unknown; event?: unknown; replies?: unknown; Guests?: unknown; Event?: unknown; Replies?: unknown };
      const guests = (b.guests ?? b.Guests) as RawRoster["guests"];
      const event = (b.event ?? b.Event) as RawRoster["event"];
      return await done(
        await runFromRaw({
          guests: Array.isArray(guests) ? guests : null,
          event: event && typeof event === "object" ? event : null,
          replies: parseReplies(b.replies ?? b.Replies) ?? [],
          hasGuestsSheet: Array.isArray(guests),
          hasEventSheet: !!event && typeof event === "object",
        }),
      );
    }

    // Raw binary body (xlsx)
    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length === 0) return bad("NO_FILE", "The request body was empty. POST the .xlsx roster file.");
    const raw = await readWorkbook(buf);
    if ("code" in raw) return reply(failure([raw as RosterIssue], [], null), 400);
    return await done(await runFromRaw(raw as RawRoster));
  } catch (err) {
    console.error(err);
    return bad("INTERNAL_ERROR", "Something went wrong while processing the roster. No emails were sent to guests.", 500);
  }
}
