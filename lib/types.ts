export type Intent = "attending" | "declined" | "unclear" | "opt_out";

export interface Guest {
  guest_id: string;
  name: string;
  email: string;
  vip: boolean;
}

export interface EventInfo {
  event_id: string;
  event_name: string;
  venue_capacity: number;
  host_email: string;
  reminder_gap_minutes: number;
  rsvp_window_minutes: number;
}

/** A guest's reply, received `minute` minutes after the first invite went out. */
export interface Reply {
  guest_id: string;
  minute: number;
  text: string;
  order: number; // original row order, used to break ties
}

export interface Interpretation {
  intent: Intent;
  plus_ones: number;
  dietary: string[]; // one entry per person with a requirement
  do_not_contact: boolean;
  reason: string;
}

export type FinalStatus = "ATTENDING" | "DECLINED" | "WAITLISTED" | "NO_REPLY";

export type EmailType =
  | "invite"
  | "reminder"
  | "clarification"
  | "confirmation"
  | "waitlist"
  | "escalation"
  | "final_headcount"
  | "roster_error";

export interface Email {
  minute: number;
  at: string; // ISO timestamp (upload time + minute)
  to: string;
  subject: string;
  body: string;
  type: EmailType;
  guest_id?: string;
}

export interface RosterIssue {
  code: string;
  message: string;
  sheet?: string;
  row?: number;
}

export interface ParsedRoster {
  guests: Guest[];
  event: EventInfo | null;
  replies: Reply[];
  errors: RosterIssue[];
  warnings: RosterIssue[];
}
