import type { Email, EmailType, EventInfo, FinalStatus, Guest, Interpretation, Reply } from "./types.ts";

type LiveState = "no_reply" | "attending" | "declined" | "opted_out" | "awaiting_clarification" | "still_unclear";

export interface GuestOutcome {
  guest_id: string;
  name: string;
  email: string;
  vip: boolean;
  status: FinalStatus;
  seats: number;
  plus_ones: number;
  dietary: string[];
  note: string;
  do_not_contact: boolean;
  reminders_sent: number;
  clarification_sent: boolean;
  replies: { minute: number; text: string; intent: string; plus_ones: number; dietary: string[]; reason: string; counted: boolean }[];
}

export interface SimulationResult {
  guests: GuestOutcome[];
  emails: Email[];
  escalations: Email[];
  final_headcount: {
    subject: string;
    to: string;
    body: string;
    lines: { guest_id: string; status: FinalStatus; seats: number }[];
    total_headcount: number;
    dietary: Record<string, number>;
  };
  summary: {
    capacity: number;
    total_headcount: number;
    seats_left: number;
    attending: number;
    declined: number;
    waitlisted: number;
    no_reply: number;
    vip_escalations: number;
    emails_sent: number;
  };
}

export const tag = (ev: EventInfo) => `[${ev.event_id}]`;

export function simulate(
  event: EventInfo,
  guests: Guest[],
  replies: Reply[],
  interpretations: Map<string, Interpretation>, // keyed by replyKey()
  startedAt: Date = new Date(),
): SimulationResult {
  const T = tag(event);
  const win = event.rsvp_window_minutes;
  const gap = event.reminder_gap_minutes;
  const emails: Email[] = [];
  const at = (m: number) => new Date(startedAt.getTime() + m * 60_000).toISOString();
  const send = (minute: number, to: string, subject: string, body: string, type: EmailType, guest_id?: string) =>
    emails.push({ minute, at: at(minute), to, subject: `${T} ${subject}`, body, type, guest_id });

  interface S {
    g: Guest;
    live: LiveState;
    plus_ones: number;
    dietary: string[];
    dnc: boolean;
    replied: boolean;
    attendingKey: [number, number] | null; // (minute, order) of the reply that made them attending
    reminders: number;
    clarified: boolean;
    history: GuestOutcome["replies"];
  }
  const st = new Map<string, S>();
  for (const g of guests)
    st.set(g.guest_id, { g, live: "no_reply", plus_ones: 0, dietary: [], dnc: false, replied: false, attendingKey: null, reminders: 0, clarified: false, history: [] });

  const closeText = `${win} minute${win === 1 ? "" : "s"}`;
  const first = (g: Guest) => g.name.split(/\s+/)[0] || "there";

  // ---- T+0: invite every guest exactly once ----
  for (const g of guests) {
    send(0, g.email, `You're invited: ${event.event_name} - please RSVP`,
      `Dear ${first(g)},\n\nYou are invited to ${event.event_name} (${event.event_id}), organised by Basil & Brass Events.\n\nPlease reply to this email and tell us:\n1. Are you coming? (yes / no)\n2. Are you bringing anyone? If so, how many people?\n3. Do you or your guests have any dietary requirements?\n\nRSVPs close in ${closeText}. Seats are limited and allocated in the order replies arrive.\nIf you would prefer not to receive any more emails about this event, just say so.\n\nWarm regards,\nBasil & Brass Events`,
      "invite", g.guest_id);
  }

  // ---- Build the timeline: replies + reminder checkpoints ----
  type Ev = { minute: number; kind: 0 | 1; order: number; reply?: Reply; reminderNo?: number };
  const timeline: Ev[] = [];
  replies.forEach((r) => timeline.push({ minute: r.minute, kind: 0, order: r.order, reply: r }));
  for (let k = 1; k <= 2; k++) if (k * gap < win) timeline.push({ minute: k * gap, kind: 1, order: k, reminderNo: k });
  // Replies at the same minute are processed before a reminder goes out.
  timeline.sort((a, b) => a.minute - b.minute || a.kind - b.kind || a.order - b.order);

  for (const ev of timeline) {
    if (ev.kind === 1) {
      for (const s of st.values()) {
        if (s.replied || s.dnc || s.reminders >= 2) continue;
        s.reminders++;
        send(ev.minute, s.g.email, `Reminder ${s.reminders} of 2: please RSVP for ${event.event_name}`,
          `Dear ${first(s.g)},\n\nWe haven't heard back from you about ${event.event_name}. Could you reply to let us know:\n1. Are you coming?\n2. Are you bringing anyone, and how many?\n3. Any dietary requirements?\n\nRSVPs close ${win - ev.minute} minute(s) from now.\n\nWarm regards,\nBasil & Brass Events`,
          "reminder", s.g.guest_id);
      }
      continue;
    }

    const r = ev.reply!;
    const s = st.get(r.guest_id);
    if (!s) continue;
    const it = interpretations.get(replyKey(r));
    if (!it) continue;
    const late = r.minute > win;
    s.history.push({ minute: r.minute, text: r.text, intent: it.intent, plus_ones: it.plus_ones, dietary: it.dietary, reason: late ? "received after the RSVP window closed - ignored" : it.reason, counted: !late });
    if (late) continue;

    s.replied = true;
    if (it.do_not_contact) s.dnc = true;

    switch (it.intent) {
      case "opt_out":
        s.live = "opted_out";
        s.plus_ones = 0;
        s.dietary = [];
        break;
      case "declined":
        s.live = "declined";
        s.plus_ones = 0;
        s.dietary = [];
        break;
      case "attending":
        if (s.live !== "attending" || !s.attendingKey) s.attendingKey = [r.minute, r.order];
        s.live = "attending";
        s.plus_ones = it.plus_ones;
        s.dietary = it.dietary;
        break;
      case "unclear":
        if (s.live === "declined" || s.live === "opted_out") break; // a later vague note doesn't reopen a decline
        if (!s.clarified && !s.dnc) {
          s.clarified = true;
          s.live = "awaiting_clarification";
          s.attendingKey = null;
          send(r.minute, s.g.email, `Quick check: are you coming to ${event.event_name}?`,
            `Dear ${first(s.g)},\n\nThank you for your reply. We weren't quite sure whether you'll be joining us, so could you confirm with a clear yes or no?\n\nIf yes, please also tell us how many people you're bringing (if any) and any dietary requirements.\n\nRSVPs close ${win - r.minute} minute(s) from now. If we don't get a clear answer by then, we won't be able to hold a seat for you.\n\nWarm regards,\nBasil & Brass Events`,
            "clarification", s.g.guest_id);
        } else {
          s.live = "still_unclear";
          s.attendingKey = null;
        }
        break;
    }
  }

  // ---- Window closes: allocate seats ----
  const cap = event.venue_capacity;
  let used = 0;
  const finalStatus = new Map<string, { status: FinalStatus; seats: number; note: string }>();
  const wanting = [...st.values()].filter((s) => s.live === "attending");
  wanting.sort((a, b) => {
    if (a.g.vip !== b.g.vip) return a.g.vip ? -1 : 1;
    const [am, ao] = a.attendingKey!;
    const [bm, bo] = b.attendingKey!;
    return am - bm || ao - bo;
  });
  for (const s of wanting) {
    const party = 1 + s.plus_ones;
    if (used + party <= cap) {
      used += party;
      finalStatus.set(s.g.guest_id, { status: "ATTENDING", seats: party, note: `Confirmed${s.plus_ones ? ` with ${s.plus_ones} plus-one(s)` : ""}${s.g.vip ? " (VIP priority)" : ""}.` });
    } else {
      finalStatus.set(s.g.guest_id, { status: "WAITLISTED", seats: 0, note: `Party of ${party} did not fit: ${cap - used} seat(s) left of ${cap}.` });
    }
  }
  for (const s of st.values()) {
    if (finalStatus.has(s.g.guest_id)) continue;
    const map: Record<LiveState, { status: FinalStatus; note: string }> = {
      no_reply: { status: "NO_REPLY", note: s.g.vip ? "VIP did not reply - escalated to host, not counted." : `No reply after ${s.reminders} reminder(s).` },
      declined: { status: "DECLINED", note: "Declined." },
      opted_out: { status: "DECLINED", note: "Asked not to be contacted - counted as not attending." },
      awaiting_clarification: { status: "DECLINED", note: "Reply was unclear and the clarification went unanswered - counted as not attending." },
      still_unclear: { status: "DECLINED", note: "Still unclear after one clarification - counted as not attending." },
      attending: { status: "ATTENDING", note: "" },
    };
    const m = map[s.live];
    finalStatus.set(s.g.guest_id, { status: m.status, seats: 0, note: m.note });
  }

  // ---- Escalations go to the host straight away when the window closes ----
  const escalations: Email[] = [];
  for (const s of st.values()) {
    if (!(s.g.vip && finalStatus.get(s.g.guest_id)!.status === "NO_REPLY")) continue;
    send(win, event.host_email, `ESCALATION [${s.g.guest_id}]`,
      `VIP guest has not replied.\n\nGuest: ${s.g.guest_id} - ${s.g.name} <${s.g.email}>\nEvent: ${event.event_id} - ${event.event_name}\n\nThe RSVP window has closed (${win} minutes) and this VIP never replied, despite the invite and ${s.reminders} reminder(s).\nThey are NOT included in the final headcount. This is your call: contact them directly and decide whether to hold a seat.`,
      "escalation", s.g.guest_id);
    escalations.push(emails[emails.length - 1]);
  }

  // ---- Tell guests where they stand (never anyone who declined or opted out) ----
  for (const s of st.values()) {
    const f = finalStatus.get(s.g.guest_id)!;
    if (s.dnc) continue;
    if (f.status === "ATTENDING") {
      send(win, s.g.email, `Your seat is confirmed for ${event.event_name}`,
        `Dear ${first(s.g)},\n\nYour place at ${event.event_name} is confirmed for ${f.seats} ${f.seats === 1 ? "person" : "people"}${s.dietary.length ? `, with these dietary requirements noted: ${s.dietary.join(", ")}` : ""}.\n\nWe look forward to seeing you.\n\nWarm regards,\nBasil & Brass Events`,
        "confirmation", s.g.guest_id);
    } else if (f.status === "WAITLISTED") {
      send(win, s.g.email, `You're on the waitlist for ${event.event_name}`,
        `Dear ${first(s.g)},\n\nThank you for your reply. Unfortunately the venue is full, so you are on the WAITLIST for ${event.event_name} and do NOT have a confirmed seat yet.\n\nIf a seat opens up for your party of ${1 + s.plus_ones}, we will email you straight away.\n\nWarm regards,\nBasil & Brass Events`,
        "waitlist", s.g.guest_id);
    }
  }

  // ---- Final headcount to the host ----
  const lines = guests.map((g) => ({ guest_id: g.guest_id, ...finalStatus.get(g.guest_id)! }));
  const total = lines.reduce((n, l) => n + l.seats, 0);
  const dietary: Record<string, number> = {};
  for (const s of st.values())
    if (finalStatus.get(s.g.guest_id)!.status === "ATTENDING") for (const d of s.dietary) dietary[d] = (dietary[d] ?? 0) + 1;
  const dietLines = Object.keys(dietary).sort().map((k) => `${k}: ${dietary[k]}`);
  const body =
    lines.map((l) => `${l.guest_id} | ${l.status} | ${l.seats}`).join("\n") +
    `\n\nTotal headcount (including plus-ones): ${total}\n` +
    `\nDietary requirements:\n${dietLines.length ? dietLines.join("\n") : "None"}\n`;
  send(win, event.host_email, "Final headcount", body, "final_headcount");
  const fh = emails[emails.length - 1];

  const outcomes: GuestOutcome[] = guests.map((g) => {
    const s = st.get(g.guest_id)!;
    const f = finalStatus.get(g.guest_id)!;
    return {
      guest_id: g.guest_id, name: g.name, email: g.email, vip: g.vip,
      status: f.status, seats: f.seats, note: f.note,
      plus_ones: f.status === "ATTENDING" || f.status === "WAITLISTED" ? s.plus_ones : 0,
      dietary: f.status === "ATTENDING" ? s.dietary : [],
      do_not_contact: s.dnc, reminders_sent: s.reminders, clarification_sent: s.clarified, replies: s.history,
    };
  });
  const count = (x: FinalStatus) => lines.filter((l) => l.status === x).length;

  return {
    guests: outcomes,
    emails,
    escalations,
    final_headcount: { subject: fh.subject, to: fh.to, body, lines: lines.map(({ guest_id, status, seats }) => ({ guest_id, status, seats })), total_headcount: total, dietary },
    summary: {
      capacity: cap, total_headcount: total, seats_left: cap - total,
      attending: count("ATTENDING"), declined: count("DECLINED"), waitlisted: count("WAITLISTED"), no_reply: count("NO_REPLY"),
      vip_escalations: escalations.length, emails_sent: emails.length,
    },
  };
}

export const replyKey = (r: Reply) => `${r.guest_id}#${r.order}`;
