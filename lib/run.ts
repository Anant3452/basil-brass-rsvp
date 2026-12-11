import { interpretReplies, type Parser } from "./interpret.ts";
import { readWorkbook, validateRoster, isEmail, type RawRoster } from "./roster.ts";
import { replyKey, simulate, type SimulationResult } from "./engine.ts";
import type { Email, EventInfo, RosterIssue } from "./types.ts";

export interface RunSuccess extends SimulationResult {
  ok: true;
  event: EventInfo;
  warnings: RosterIssue[];
  parser: Parser;
  model?: string;
  parser_note?: string;
  final_headcount_text: string;
  started_at: string;
  window_closes_at: string;
}

export interface RunFailure {
  ok: false;
  error: "INVALID_ROSTER";
  message: string;
  errors: RosterIssue[];
  warnings: RosterIssue[];
  /** The notice the host receives explaining the problem (always present; emailed only when a valid host email exists). */
  host_notification: Email;
  emails: Email[]; // never contains guest emails
  guests_emailed: 0;
}

export type RunResult = RunSuccess | RunFailure;

export function failure(errors: RosterIssue[], warnings: RosterIssue[], event: Partial<EventInfo> | null): RunFailure {
  const id = event?.event_id || "NO-EVENT-ID";
  const host = event?.host_email && isEmail(event.host_email) ? event.host_email : null;
  const body =
    `The guest list for ${event?.event_name || id} could not be processed, so NO emails have been sent to any guest.\n\n` +
    `Please fix the following and upload the file again:\n` +
    errors.map((e, i) => `${i + 1}. ${e.message}`).join("\n") +
    (warnings.length ? `\n\nAlso worth checking:\n` + warnings.map((w) => `- ${w.message}`).join("\n") : "");
  // Always tell the host. With no usable host email the notice is shown on screen / returned by the API instead of mailed.
  const note: Email = {
    minute: 0,
    at: new Date().toISOString(),
    to: host ?? "host (no valid host email in file - shown on screen)",
    subject: `[${id}] Guest list problem - nothing sent to guests`,
    body,
    type: "roster_error",
  };
  return {
    ok: false,
    error: "INVALID_ROSTER",
    message: `The roster has ${errors.length} problem(s); nothing was sent to guests. ${errors.map((e) => e.message).join(" ")}`,
    errors,
    warnings,
    host_notification: note,
    emails: host ? [note] : [],
    guests_emailed: 0,
  };
}

export async function runFromRaw(raw: RawRoster): Promise<RunResult> {
  const parsed = validateRoster(raw);
  if (parsed.errors.length || !parsed.event) return failure(parsed.errors, parsed.warnings, parsed.event);

  const started = new Date();
  const { results, parser, model, note } = await interpretReplies(parsed.replies.map((r) => ({ id: replyKey(r), text: r.text })));
  const sim = simulate(parsed.event, parsed.guests, parsed.replies, results, started);
  return {
    ok: true,
    event: parsed.event,
    warnings: parsed.warnings,
    parser,
    model,
    parser_note: note,
    started_at: started.toISOString(),
    window_closes_at: new Date(started.getTime() + parsed.event.rsvp_window_minutes * 60_000).toISOString(),
    final_headcount_text: sim.final_headcount.body,
    ...sim,
  };
}

export async function runFromWorkbook(buf: ArrayBuffer | Buffer): Promise<RunResult> {
  const raw = await readWorkbook(buf);
  if ("code" in raw) return failure([raw as RosterIssue], [], null);
  return runFromRaw(raw as RawRoster);
}
