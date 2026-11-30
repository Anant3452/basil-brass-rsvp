import ExcelJS from "exceljs";
import type { EventInfo, Guest, ParsedRoster, Reply, RosterIssue } from "./types.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (s: string) => EMAIL_RE.test(s.trim());

const normKey = (k: unknown) =>
  String(k ?? "").trim().toLowerCase().replace(/[\s\-]+/g, "_");

/** Turn whatever ExcelJS gives us (rich text, hyperlinks, formulas, dates) into a plain value. */
function cellValue(v: unknown): string | number | boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v.trim() === "" ? null : v.trim();
  if (typeof v === "number" || typeof v === "boolean") return v;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.richText))
      return cellValue((o.richText as { text: string }[]).map((r) => r.text).join(""));
    if ("text" in o) return cellValue(o.text);
    if ("result" in o) return cellValue(o.result);
    if ("error" in o) return null;
  }
  return String(v);
}

type Row = Record<string, string | number | boolean | null>;

function sheetRows(ws: ExcelJS.Worksheet): { headers: string[]; rows: { row: number; data: Row }[] } {
  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, col) => {
    headers[col] = normKey(cellValue(cell.value));
  });
  const rows: { row: number; data: Row }[] = [];
  ws.eachRow({ includeEmpty: false }, (r, rowNumber) => {
    if (rowNumber === 1) return;
    const data: Row = {};
    let any = false;
    headers.forEach((h, col) => {
      if (!h) return;
      const val = cellValue(r.getCell(col).value);
      data[h] = val;
      if (val !== null) any = true;
    });
    if (any) rows.push({ row: rowNumber, data });
  });
  return { headers: headers.filter(Boolean), rows };
}

function findSheet(wb: ExcelJS.Workbook, names: string[], mustHave: string[]) {
  for (const ws of wb.worksheets) if (names.includes(normKey(ws.name))) return ws;
  // Fall back to header sniffing if a sheet was renamed.
  for (const ws of wb.worksheets) {
    const { headers } = sheetRows(ws);
    if (mustHave.every((h) => headers.includes(h))) return ws;
  }
  return undefined;
}

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  return Number.isFinite(n) ? n : null;
}

function parseVip(v: unknown): boolean | null {
  if (v === null || v === undefined || v === "") return false;
  if (typeof v === "boolean") return v;
  const s = String(v).trim().toLowerCase();
  if (["yes", "y", "true", "1", "vip"].includes(s)) return true;
  if (["no", "n", "false", "0", "-"].includes(s)) return false;
  return null;
}

/** Plain-object input (used by the JSON API) goes through the same validation as Excel. */
export interface RawRoster {
  guests?: Row[] | null;
  event?: Row | Row[] | null;
  replies?: Row[] | null;
  hasGuestsSheet?: boolean;
  hasEventSheet?: boolean;
}

export async function readWorkbook(buf: ArrayBuffer | Buffer): Promise<RawRoster | RosterIssue> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as ArrayBuffer);
  } catch {
    return {
      code: "UNREADABLE_FILE",
      message: "The file could not be read as an Excel workbook (.xlsx). Please upload the roster using the provided template.",
    };
  }
  const gws = findSheet(wb, ["guests", "guest", "guest_list"], ["guest_id", "email"]);
  const ews = findSheet(wb, ["event", "events", "event_details"], ["event_id", "host_email"]);
  const rws = findSheet(wb, ["replies", "reply", "responses", "rsvps"], ["guest_id", "reply"]);
  return {
    hasGuestsSheet: !!gws,
    hasEventSheet: !!ews,
    guests: gws ? sheetRows(gws).rows.map((r) => ({ ...r.data, __row: r.row })) : null,
    event: ews ? sheetRows(ews).rows.map((r) => ({ ...r.data, __row: r.row })) : null,
    replies: rws ? sheetRows(rws).rows.map((r) => ({ ...r.data, __row: r.row })) : [],
  };
}

export function validateRoster(raw: RawRoster): ParsedRoster {
  const errors: RosterIssue[] = [];
  const warnings: RosterIssue[] = [];
  const guests: Guest[] = [];
  let event: EventInfo | null = null;

  // ---------- Event sheet ----------
  const eventRows = raw.event == null ? null : Array.isArray(raw.event) ? raw.event : [raw.event];
  if (raw.hasEventSheet === false || eventRows === null) {
    errors.push({ code: "MISSING_EVENT_SHEET", sheet: "Event", message: "The 'Event' sheet is missing. Add a sheet named 'Event' with one row of event details." });
  } else if (eventRows.length === 0) {
    errors.push({ code: "EMPTY_EVENT_SHEET", sheet: "Event", message: "The 'Event' sheet has no event details row." });
  } else {
    if (eventRows.length > 1)
      warnings.push({ code: "MULTIPLE_EVENT_ROWS", sheet: "Event", message: `The 'Event' sheet has ${eventRows.length} rows; only the first one is used.` });
    const e = eventRows[0];
    const row = (e.__row as number) ?? 2;
    const event_id = str(e.event_id);
    const event_name = str(e.event_name);
    const host_email = str(e.host_email);
    const cap = num(e.venue_capacity);
    const gap = num(e.reminder_gap_minutes);
    const win = num(e.rsvp_window_minutes);

    if (!event_id) errors.push({ code: "MISSING_EVENT_ID", sheet: "Event", row, message: "The event has no event_id." });
    if (!event_name) warnings.push({ code: "MISSING_EVENT_NAME", sheet: "Event", row, message: "The event has no event_name; the event ID will be used instead." });
    if (!host_email) errors.push({ code: "MISSING_HOST_EMAIL", sheet: "Event", row, message: "The event has no host_email, so there is nobody to report to." });
    else if (!isEmail(host_email)) errors.push({ code: "INVALID_HOST_EMAIL", sheet: "Event", row, message: `The host_email '${host_email}' is not a valid email address.` });
    if (cap === null) errors.push({ code: "INVALID_CAPACITY", sheet: "Event", row, message: "venue_capacity is missing or not a number." });
    else if (cap <= 0 || !Number.isInteger(cap)) errors.push({ code: "INVALID_CAPACITY", sheet: "Event", row, message: `venue_capacity must be a whole number greater than 0 (got ${cap}).` });
    if (gap === null) errors.push({ code: "INVALID_REMINDER_GAP", sheet: "Event", row, message: "reminder_gap_minutes is missing or not a number." });
    else if (gap <= 0) errors.push({ code: "INVALID_REMINDER_GAP", sheet: "Event", row, message: `reminder_gap_minutes must be greater than 0 (got ${gap}).` });
    if (win === null) errors.push({ code: "INVALID_RSVP_WINDOW", sheet: "Event", row, message: "rsvp_window_minutes is missing or not a number." });
    else if (win <= 0) errors.push({ code: "INVALID_RSVP_WINDOW", sheet: "Event", row, message: `rsvp_window_minutes must be greater than 0 (got ${win}).` });

    if (gap !== null && win !== null && gap > 0 && win > 0) {
      if (gap >= win) warnings.push({ code: "NO_REMINDERS_POSSIBLE", sheet: "Event", row, message: `reminder_gap_minutes (${gap}) is not shorter than rsvp_window_minutes (${win}), so no reminders can be sent before the window closes.` });
      if (win > 120) warnings.push({ code: "WINDOW_OVER_TWO_HOURS", sheet: "Event", row, message: `The RSVP window is ${win} minutes; the owner expects the final headcount within 2 hours (120 minutes).` });
    }

    event = {
      event_id,
      event_name: event_name || event_id,
      venue_capacity: cap ?? 0,
      host_email,
      reminder_gap_minutes: gap ?? 0,
      rsvp_window_minutes: win ?? 0,
    };
  }

  // ---------- Guests sheet ----------
  if (raw.hasGuestsSheet === false || raw.guests == null) {
    errors.push({ code: "MISSING_GUESTS_SHEET", sheet: "Guests", message: "The 'Guests' sheet is missing. Add a sheet named 'Guests' with columns guest_id, name, email, vip." });
  } else if (raw.guests.length === 0) {
    errors.push({ code: "EMPTY_GUEST_LIST", sheet: "Guests", message: "The guest list is empty. Add at least one guest to the 'Guests' sheet." });
  } else {
    const seenIds = new Map<string, number>();
    const seenEmails = new Map<string, string>();
    raw.guests.forEach((g, i) => {
      const row = (g.__row as number) ?? i + 2;
      const guest_id = str(g.guest_id);
      const name = str(g.name);
      const email = str(g.email);
      const vip = parseVip(g.vip);
      const who = guest_id || `row ${row}`;

      if (!guest_id) errors.push({ code: "MISSING_GUEST_ID", sheet: "Guests", row, message: `The guest on row ${row}${name ? ` (${name})` : ""} has no guest_id.` });
      else if (seenIds.has(guest_id)) errors.push({ code: "DUPLICATE_GUEST_ID", sheet: "Guests", row, message: `guest_id ${guest_id} appears more than once (rows ${seenIds.get(guest_id)} and ${row}).` });
      else seenIds.set(guest_id, row);

      if (!email) errors.push({ code: "MISSING_GUEST_EMAIL", sheet: "Guests", row, message: `Guest ${who}${name ? ` (${name})` : ""} has no email address, so they cannot be contacted.` });
      else if (!isEmail(email)) errors.push({ code: "INVALID_GUEST_EMAIL", sheet: "Guests", row, message: `Guest ${who} has an invalid email address: '${email}'.` });
      else {
        const k = email.toLowerCase();
        if (seenEmails.has(k)) warnings.push({ code: "DUPLICATE_GUEST_EMAIL", sheet: "Guests", row, message: `Guest ${who} shares the email ${email} with guest ${seenEmails.get(k)}.` });
        else seenEmails.set(k, who);
      }
      if (!name) warnings.push({ code: "MISSING_GUEST_NAME", sheet: "Guests", row, message: `Guest ${who} has no name; they will be addressed as 'Guest'.` });
      if (vip === null) warnings.push({ code: "UNCLEAR_VIP", sheet: "Guests", row, message: `Guest ${who} has an unrecognised vip value '${str(g.vip)}'; treated as not VIP.` });

      guests.push({ guest_id, name: name || "Guest", email, vip: vip ?? false });
    });
  }

  // ---------- Optional Replies sheet (simulated guest replies) ----------
  const replies: Reply[] = [];
  const ids = new Set(guests.map((g) => g.guest_id));
  (raw.replies ?? []).forEach((r, i) => {
    const row = (r.__row as number) ?? i + 2;
    const guest_id = str(r.guest_id);
    const text = str(r.reply ?? r.reply_text ?? r.message ?? r.text);
    const minute = num(r.minutes_after_start ?? r.minute ?? r.minutes ?? r.received_after_minutes);
    if (!guest_id && !text) return;
    if (!ids.has(guest_id)) {
      warnings.push({ code: "REPLY_UNKNOWN_GUEST", sheet: "Replies", row, message: `A reply on row ${row} is from unknown guest_id '${guest_id}'; it was ignored.` });
      return;
    }
    if (!text) {
      warnings.push({ code: "EMPTY_REPLY", sheet: "Replies", row, message: `The reply on row ${row} from ${guest_id} is empty; it was ignored.` });
      return;
    }
    replies.push({ guest_id, text, minute: minute !== null && minute >= 0 ? minute : 1, order: i });
  });

  return { guests, event, replies, errors, warnings };
}
