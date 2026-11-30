"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/* Types (mirror the API response)                                    */
/* ------------------------------------------------------------------ */
type Status = "ATTENDING" | "DECLINED" | "WAITLISTED" | "NO_REPLY";
interface Email { minute: number; at: string; to: string; subject: string; body: string; type: string; guest_id?: string }
interface Issue { code: string; message: string; sheet?: string; row?: number }
interface GuestOut {
  guest_id: string; name: string; email: string; vip: boolean; status: Status; seats: number; plus_ones: number;
  dietary: string[]; note: string; reminders_sent: number; clarification_sent: boolean; do_not_contact: boolean;
  replies: { minute: number; text: string; intent: string; plus_ones?: number; dietary?: string[]; reason: string; counted: boolean }[];
}
interface Result {
  ok: boolean; message?: string; errors?: Issue[]; warnings?: Issue[]; host_notification?: Email | null;
  event?: { event_id: string; event_name: string; venue_capacity: number; host_email: string; reminder_gap_minutes: number; rsvp_window_minutes: number };
  final_headcount?: { subject: string; to: string; body: string; total_headcount: number; dietary: Record<string, number>; lines?: { guest_id: string; status: Status; seats: number }[] };
  escalations?: Email[]; emails?: Email[]; guests?: GuestOut[]; parser?: string; model?: string; parser_note?: string;
  summary?: { capacity: number; total_headcount: number; seats_left: number; attending: number; declined: number; waitlisted: number; no_reply: number; vip_escalations: number; emails_sent: number };
}
interface ReplyRow { guest_id: string; minutes_after_start: string; reply: string }

/* ------------------------------------------------------------------ */
/* Icons (inline, stroke-based)                                       */
/* ------------------------------------------------------------------ */
const P: Record<string, string> = {
  upload: "M12 16V4m0 0L7 9m5-5 5 5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  sheet: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5M9 13h6M9 17h6M12 11v8",
  spark: "M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16l-1.8-4.5L5 9.7l5.2-1.8L12 3Zm6 11 .8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8L18 14Z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6 6 18",
  alert: "M12 9v4m0 4h.01M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z",
  mail: "M4 6h16a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1Zm-1 1 9 6 9-6",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  users: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  search: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z",
  download: "M12 4v12m0 0 5-5m-5 5-5-5M4 20h16",
  copy: "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1Zm-4 6H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  github: "M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  chev: "M6 9l6 6 6-6",
  info: "M12 16v-4m0-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3Zm-3.5 9 2.5 2.5 4.5-5",
  utensils: "M7 3v8m-3-8v5a3 3 0 0 0 6 0V3M7 11v10m10-18c-2 1.5-3 4-3 7v3h3m0-10v18",
  crown: "M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8Z",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9Zm4.3 13a2 2 0 0 0 3.4 0",
  seat: "M5 21v-4m14 4v-4M6 13V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v7M4 13h16v4H4v-4Z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  refresh: "M20 11a8 8 0 0 0-14.9-3.9L4 9m0-5v5h5m-5 4a8 8 0 0 0 14.9 3.9L20 15m0 5v-5h-5",
  filter: "M3 5h18l-7 8v6l-4 2v-8L3 5Z",
};
function Icon({ name, size = 16, stroke = 1.8 }: { name: keyof typeof P | string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                */
/* ------------------------------------------------------------------ */
const SAMPLES = [
  { file: "BasilBrass_Input_Template.xlsx", title: "Official template", desc: "1 VIP guest · no replies", kind: "star" },
  { file: "02_full_scenario_with_replies.xlsx", title: "Full event", desc: "10 guests · 8 seats · free-text replies", kind: "ok" },
  { file: "03_invalid_missing_event_sheet.xlsx", title: "Missing Event sheet", desc: "Invalid file", kind: "bad" },
  { file: "04_invalid_empty_guest_list.xlsx", title: "Empty guest list", desc: "Invalid file", kind: "bad" },
  { file: "05_invalid_guest_without_email.xlsx", title: "Guest without email", desc: "Invalid file", kind: "bad" },
  { file: "06_invalid_no_host_email.xlsx", title: "No host email", desc: "Invalid file", kind: "bad" },
] as const;

const LOAD_STEPS = ["Validating the guest list", "Sending invitations", "Reading replies with AI", "Following up & reminding", "Allocating seats"];

const STATUS_META: Record<Status, { label: string; color: string }> = {
  ATTENDING: { label: "Attending", color: "var(--green)" },
  WAITLISTED: { label: "Waitlisted", color: "var(--amber)" },
  DECLINED: { label: "Declined", color: "var(--slate)" },
  NO_REPLY: { label: "No reply", color: "var(--rose)" },
};

const TYPE_LABEL: Record<string, string> = {
  invite: "Invite", reminder: "Reminder", clarification: "Clarification", confirmation: "Confirmed",
  waitlist: "Waitlist", escalation: "Escalation", final_headcount: "Final headcount", roster_error: "Roster error",
};

const AVATAR = ["#2f7d5b", "#a87b2c", "#3c6fb0", "#8a4fa3", "#b5553f", "#2f8a8a", "#6b6f2c", "#9a4a6a"];
const avatarColor = (s: string) => AVATAR[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR.length];
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const fmtSize = (b: number) => (b < 1024 ? `${b} B` : `${(b / 1024).toFixed(1)} KB`);

/* ------------------------------------------------------------------ */
/* Small components                                                   */
/* ------------------------------------------------------------------ */
function MailItem({ e }: { e: Email }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mail-item">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className={`typ ${e.type}`}>{TYPE_LABEL[e.type] ?? e.type}</span>
        <span style={{ minWidth: 0 }}>
          <div className="subj">{e.subject}</div>
          <div className="to">to {e.to}</div>
        </span>
        <span className={`chev ${open ? "open" : ""}`}><Icon name="chev" /></span>
      </button>
      {open && <pre>{e.body}</pre>}
    </div>
  );
}

function EmailPreview({ e, title, icon, onCopy }: { e: Email; title: string; icon: string; onCopy?: () => void }) {
  return (
    <div className="mail">
      <div className="mail-actions">
        <h3><Icon name={icon} /> {title}</h3>
        {onCopy && <button className="btn btn-quiet btn-sm" onClick={onCopy}><Icon name="copy" size={14} /> Copy</button>}
      </div>
      <div className="mail-top">
        <div className="mail-row"><span>To</span><span>{e.to}</span></div>
        <div className="mail-row"><span>Subject</span><b>{e.subject}</b></div>
      </div>
      <pre className="mail-body">{e.body}</pre>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */
export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [res, setRes] = useState<Result | null>(null);
  const [rows, setRows] = useState<ReplyRow[]>([]);
  const [repliesOpen, setRepliesOpen] = useState(false);
  const [tab, setTab] = useState<"summary" | "guests" | "outbox">("summary");
  const [toast, setToast] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "ALL">("ALL");
  const [openGuest, setOpenGuest] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const input = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 1800); };

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    setFile(f); setRes(null); setRows([]);
  };

  async function loadSample(name: string) {
    try {
      const blob = await fetch(`/samples/${name}`).then((r) => r.blob());
      pick(new File([blob], name, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      flash(`Loaded ${name}`);
      document.getElementById("upload")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {
      flash("Couldn't load that sample");
    }
  }

  async function run() {
    if (!file || busy) return;
    setBusy(true); setRes(null); setStep(0); setTab("summary"); setOpenGuest(null); setQuery(""); setStatusFilter("ALL"); setTypeFilter("all");
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, LOAD_STEPS.length - 1)), 550);
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const clean = rows.filter((r) => r.guest_id.trim() && r.reply.trim());
      if (clean.length) fd.append("replies", JSON.stringify(clean.map((r) => ({ ...r, guest_id: r.guest_id.trim(), minutes_after_start: Number(r.minutes_after_start) || 1 }))));
      const started = Date.now();
      const r = await fetch("/api/process", { method: "POST", body: fd });
      const json = (await r.json()) as Result;
      const wait = Math.max(0, 1400 - (Date.now() - started)); // let the steps read naturally
      await new Promise((ok) => setTimeout(ok, wait));
      setRes(json);
    } catch {
      setRes({ ok: false, message: "Could not reach the server.", errors: [{ code: "NETWORK", message: "Could not reach the server. Check your connection and try again." }] });
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") run(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const setRow = (i: number, k: keyof ReplyRow, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const addRow = () => { setRows((rs) => [...rs, { guest_id: "", minutes_after_start: String(2 + rs.length * 3), reply: "" }]); setRepliesOpen(true); };

  const guests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (res?.guests ?? []).filter((g) =>
      (statusFilter === "ALL" || g.status === statusFilter) &&
      (!q || `${g.guest_id} ${g.name} ${g.email}`.toLowerCase().includes(q)));
  }, [res, query, statusFilter]);

  const outbox = useMemo(() => {
    const list = (res?.emails ?? []).filter((e) => typeFilter === "all" || e.type === typeFilter);
    const groups = new Map<number, Email[]>();
    for (const e of list) groups.set(e.minute, [...(groups.get(e.minute) ?? []), e]);
    return [...groups.entries()].sort((a, b) => a[0] - b[0]);
  }, [res, typeFilter]);

  const emailTypes = useMemo(() => [...new Set((res?.emails ?? []).map((e) => e.type))], [res]);

  function copy(text: string, what: string) {
    navigator.clipboard?.writeText(text).then(() => flash(`${what} copied`), () => flash("Copy failed"));
  }
  function downloadJson() {
    if (!res) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(res, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${res.event?.event_id ?? "result"}-headcount.json`; a.click();
    URL.revokeObjectURL(url);
  }

  const s = res?.summary;
  const fh = res?.final_headcount;
  const fhEmail = res?.emails?.find((e) => e.type === "final_headcount");
  const aiName = res?.parser === "gemini" ? `Gemini${res.model ? ` · ${res.model}` : ""}` : res?.parser === "claude" ? "Claude" : res?.parser === "rules" ? "Keyword rules (fallback)" : "No replies to read";
  const curl = `curl -X POST \\\n  -F "file=@roster.xlsx" \\\n  https://basilbrass-headcount.vercel.app/api/process`;

  return (
    <>
      {/* ---------------- Nav ---------------- */}
      <nav className="nav">
        <div className="container nav-inner">
          <a href="#" className="logo">
            <span className="logo-mark"><Icon name="seat" size={15} stroke={2} /></span>
            Basil &amp; Brass <small>RSVP</small>
          </a>
          <div className="nav-links">
            <a className="nav-link hide-sm" href="#how">How it works</a>
            <a className="nav-link hide-sm" href="#api">API</a>
            <a className="nav-link" href="https://github.com/Anant3452/basil-brass-rsvp" target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Icon name="github" /> GitHub
            </a>
          </div>
        </div>
      </nav>

      <main className="container">
        {/* ---------------- Hero ---------------- */}
        <header className="hero">
          <span className="eyebrow"><span className="dot">New</span> AI reads every RSVP reply for you</span>
          <h1>Get the headcount right, <em>every&nbsp;time.</em></h1>
          <p className="lede">
            Upload one event&apos;s guest list. We invite every guest, chase the quiet ones, make sense of replies like
            &ldquo;maybe, bringing my wife&rdquo;, and hand the host a final headcount they can trust.
          </p>
          <div className="hero-points">
            <span><Icon name="check" /> VIPs seated first</span>
            <span><Icon name="check" /> Max two reminders</span>
            <span><Icon name="check" /> Waitlist when full</span>
            <span><Icon name="check" /> Never contacts the caterer</span>
          </div>
        </header>

        {/* ---------------- Workspace ---------------- */}
        <section className="workspace">
          <div className="card card-pad" id="upload">
            <div className="card-head">
              <h2 className="card-title"><span className="step-num">1</span> Upload guest list</h2>
              <span className="subtle">.xlsx · template format</span>
            </div>

            {!file ? (
              <div
                className={`drop ${over ? "over" : ""}`}
                role="button" tabIndex={0}
                onClick={() => input.current?.click()}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
              >
                <div className="drop-icon"><Icon name="upload" size={20} /></div>
                <h3>Drop your guest list, or <u>browse</u></h3>
                <div className="subtle">Excel workbook, one event per file</div>
                <div className="chips">
                  <span className="chip"><b>Guests</b> id · name · email · vip</span>
                  <span className="chip"><b>Event</b> capacity · host · timings</span>
                  <span className="chip"><b>Replies</b> optional</span>
                </div>
              </div>
            ) : (
              <div className="file-row">
                <div className="file-icon"><Icon name="sheet" size={20} /></div>
                <div className="file-meta">
                  <b>{file.name}</b>
                  <span className="subtle">{fmtSize(file.size)} · ready to process</span>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => input.current?.click()}>Replace</button>
                <button className="btn btn-quiet btn-icon" aria-label="Remove file" onClick={() => { setFile(null); setRes(null); setRows([]); }}><Icon name="x" /></button>
              </div>
            )}
            <input ref={input} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />

            <div className="disclosure" style={{ marginTop: 16 }}>
              <button className="disc-head" onClick={() => setRepliesOpen((o) => !o)} aria-expanded={repliesOpen}>
                <span className="left">
                  <span className="step-num" style={{ background: "var(--brass-soft)", color: "var(--brass)" }}>2</span>
                  Guest replies <span className="subtle" style={{ fontWeight: 400 }}>· optional</span>
                  <span className={`count ${rows.length ? "on" : ""}`}>{rows.length}</span>
                </span>
                <span className={`chev ${repliesOpen ? "open" : ""}`}><Icon name="chev" /></span>
              </button>
              {repliesOpen && (
                <div className="disc-body">
                  <div className="callout">
                    <Icon name="spark" />
                    <span>Type what a guest wrote back, in their own words. The AI works out if they&apos;re coming, how many they&apos;re bringing, and any dietary needs. Replies typed here <b>replace</b> the file&apos;s Replies sheet.</span>
                  </div>
                  {rows.length > 0 && (
                    <div className="reply-grid">
                      <span className="h">Guest ID</span><span className="h">Minute</span><span className="h">What they wrote</span><span />
                      {rows.map((r, i) => (
                        <div key={i} style={{ display: "contents" }}>
                          <input className="input mono" value={r.guest_id} placeholder="G001" aria-label="Guest ID" onChange={(e) => setRow(i, "guest_id", e.target.value)} />
                          <input className="input" type="number" min={0} value={r.minutes_after_start} aria-label="Minute" onChange={(e) => setRow(i, "minutes_after_start", e.target.value)} />
                          <input className="input" value={r.reply} placeholder="Yes! Coming with my wife, she's vegan." aria-label="Reply text" onChange={(e) => setRow(i, "reply", e.target.value)} />
                          <button className="btn btn-quiet btn-icon" aria-label="Remove reply" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}><Icon name="trash" size={15} /></button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={addRow}><Icon name="plus" size={14} /> Add reply</button>
                </div>
              )}
            </div>

            <div className="run-bar">
              <span className="subtle" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Icon name="clock" size={14} /> The whole RSVP window is simulated instantly
              </span>
              <button className="btn btn-primary btn-lg" onClick={run} disabled={!file || busy}>
                {busy ? "Processing…" : <>Run headcount <Icon name="arrow" /></>}
                {!busy && <span className="kbd">⌘↵</span>}
              </button>
            </div>
          </div>

          <aside className="card card-pad">
            <div className="card-head">
              <h2 className="card-title">Try a sample</h2>
              <span className="subtle">one click to load</span>
            </div>
            {SAMPLES.map((x) => (
              <div className="sample" key={x.file}>
                <div className={`sample-icon ${x.kind}`}><Icon name={x.kind === "bad" ? "alert" : x.kind === "star" ? "sheet" : "users"} /></div>
                <div className="sample-body">
                  <b>{x.title}</b>
                  <span>{x.desc}</span>
                </div>
                <div className="sample-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => loadSample(x.file)}>Use</button>
                  <a className="btn btn-quiet btn-icon" href={`/samples/${x.file}`} download aria-label={`Download ${x.file}`} title="Download"><Icon name="download" size={15} /></a>
                </div>
              </div>
            ))}
          </aside>
        </section>

        {/* ---------------- Results ---------------- */}
        <div ref={resultsRef} className="results" style={{ display: busy || res ? "block" : "none" }}>
          {busy && (
            <div className="card">
              <div className="loading">
                {LOAD_STEPS.map((t, i) => (
                  <div key={t} className={`ld-step ${i < step ? "done" : i === step ? "active" : ""}`}>
                    <span className="ld-ic">{i < step && <Icon name="check" size={12} stroke={3} />}</span>
                    {t}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!busy && res && !res.ok && (
            <div className="grid-2">
              <div className="card">
                <div className="err-head">
                  <div className="err-icon"><Icon name="alert" size={20} /></div>
                  <div>
                    <h2>This file needs fixing</h2>
                    <p>We found {res.errors?.length ?? 1} problem{(res.errors?.length ?? 1) === 1 ? "" : "s"}. Fix {(res.errors?.length ?? 1) === 1 ? "it" : "them"} and upload again.</p>
                    <span className="safe"><Icon name="shield" size={14} /> Nothing was sent to any guest</span>
                  </div>
                </div>
                {(res.errors ?? []).map((e, i) => (
                  <div className="issue" key={i}>
                    <span className="n">{i + 1}</span>
                    <div>
                      <div>{e.message}</div>
                      <div className="issue-code"><span>{e.code}</span>{e.sheet && <span>Sheet: {e.sheet}</span>}{e.row && <span>Row {e.row}</span>}</div>
                    </div>
                  </div>
                ))}
                {(res.warnings?.length ?? 0) > 0 && (
                  <div style={{ padding: "4px 22px 18px" }}>
                    {res.warnings!.map((w, i) => <div key={i} className="callout warn"><Icon name="info" />{w.message}</div>)}
                  </div>
                )}
              </div>
              <div>
                {res.host_notification ? (
                  <EmailPreview e={res.host_notification} title="Email to the host" icon="mail" onCopy={() => copy(`Subject: ${res.host_notification!.subject}\n\n${res.host_notification!.body}`, "Email")} />
                ) : (
                  <div className="card card-pad">
                    <h3 className="card-title" style={{ marginBottom: 8 }}><Icon name="mail" /> Email to the host</h3>
                    <p className="subtle" style={{ margin: 0 }}>The file has no usable host email, so the problem is shown here instead of being emailed.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {!busy && res?.ok && s && fh && (
            <>
              {res.parser_note && <div className="notice"><Icon name="info" /> {res.parser_note}</div>}
              {(res.warnings?.length ?? 0) > 0 && <div className="notice"><Icon name="alert" /> {res.warnings!.map((w) => w.message).join(" · ")}</div>}

              <div className="card">
                <div className="res-head">
                  <div>
                    <div className="res-title">
                      <span className="id-chip">{res.event?.event_id}</span>
                      <h2>{res.event?.event_name}</h2>
                    </div>
                    <div className="meta">
                      <span><Icon name="seat" size={14} /> {s.capacity} seats</span>
                      <span><Icon name="bell" size={14} /> Reminder every {res.event?.reminder_gap_minutes} min</span>
                      <span><Icon name="clock" size={14} /> Closed after {res.event?.rsvp_window_minutes} min</span>
                      <span><Icon name="send" size={14} /> {s.emails_sent} emails sent</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span className={`ai-badge ${res.parser === "gemini" || res.parser === "claude" ? "" : "rules"}`}><Icon name="spark" size={14} /> Replies read by {aiName}</span>
                    <button className="btn btn-ghost btn-sm" onClick={downloadJson}><Icon name="download" size={14} /> JSON</button>
                  </div>
                </div>
                <div className="kpis">
                  <div className="kpi hero-kpi">
                    <div className="label">Final headcount</div>
                    <div className="value">{s.total_headcount} <small>/ {s.capacity} seats</small></div>
                    <div className="bar" title={`${s.total_headcount} of ${s.capacity} seats filled`}>
                      <i style={{ width: `${Math.min(100, (s.total_headcount / Math.max(1, s.capacity)) * 100)}%`, background: "var(--accent)" }} />
                    </div>
                  </div>
                  {([["ATTENDING", s.attending], ["WAITLISTED", s.waitlisted], ["DECLINED", s.declined], ["NO_REPLY", s.no_reply]] as [Status, number][]).map(([k, v]) => (
                    <div className="kpi" key={k}>
                      <div className="label"><span className="dotc" style={{ background: STATUS_META[k].color }} /> {STATUS_META[k].label}</div>
                      <div className="value">{v}</div>
                    </div>
                  ))}
                  <div className="kpi">
                    <div className="label"><Icon name="crown" size={12} /> Escalations</div>
                    <div className="value" style={{ color: s.vip_escalations ? "var(--rose)" : undefined }}>{s.vip_escalations}</div>
                  </div>
                </div>
              </div>

              <div className="tabs" role="tablist">
                <button role="tab" className={`tab ${tab === "summary" ? "active" : ""}`} onClick={() => setTab("summary")}><Icon name="mail" size={14} /> Summary</button>
                <button role="tab" className={`tab ${tab === "guests" ? "active" : ""}`} onClick={() => setTab("guests")}><Icon name="users" size={14} /> Guests <span className="count">{res.guests?.length}</span></button>
                <button role="tab" className={`tab ${tab === "outbox" ? "active" : ""}`} onClick={() => setTab("outbox")}><Icon name="send" size={14} /> Outbox <span className="count">{res.emails?.length}</span></button>
              </div>

              {tab === "summary" && (
                <div className="grid-2 fade">
                  <div className="mail">
                    <div className="mail-actions">
                      <h3><Icon name="mail" /> Final headcount email</h3>
                      <button className="btn btn-quiet btn-sm" onClick={() => copy(`Subject: ${fh.subject}\n\n${fh.body}`, "Headcount")}><Icon name="copy" size={14} /> Copy</button>
                    </div>
                    <div className="mail-top">
                      <div className="mail-row"><span>To</span><span>{fh.to}</span></div>
                      <div className="mail-row"><span>Subject</span><b>{fh.subject}</b></div>
                    </div>
                    <div style={{ padding: "8px 0" }}>
                      {(fh.lines ?? res.guests!.map((g) => ({ guest_id: g.guest_id, status: g.status, seats: g.seats }))).map((l) => (
                        <div className="hc-line" key={l.guest_id}>
                          <span>{l.guest_id}</span>
                          <span><span className={`pill ${l.status}`}>{l.status}</span></span>
                          <span style={{ textAlign: "right", fontWeight: 600 }}>{l.seats}</span>
                        </div>
                      ))}
                    </div>
                    <div className="hc-total">
                      <span className="subtle">Total headcount (incl. plus-ones)</span>
                      <b>{fh.total_headcount}</b>
                    </div>
                    <details style={{ borderTop: "1px solid var(--line)" }}>
                      <summary className="subtle" style={{ padding: "10px 18px", cursor: "pointer" }}>View as plain text</summary>
                      <pre className="mail-body" style={{ paddingTop: 0 }}>{fhEmail?.body ?? fh.body}</pre>
                    </details>
                  </div>

                  <div className="side-stack">
                    <div className="card card-pad">
                      <div className="card-head" style={{ marginBottom: 12 }}>
                        <h3 className="card-title"><Icon name="crown" /> VIP escalations</h3>
                        <span className="count">{res.escalations?.length ?? 0}</span>
                      </div>
                      {res.escalations?.length ? res.escalations.map((e, i) => {
                        const g = res.guests?.find((x) => x.guest_id === e.guest_id);
                        return (
                          <div className="alert-card" key={i}>
                            <div className="ic"><Icon name="bell" size={15} /></div>
                            <div>
                              <b>{e.subject}</b>
                              <p>{g?.name ?? e.guest_id} hasn&apos;t replied. Not counted; the host decides.</p>
                            </div>
                          </div>
                        );
                      }) : <div className="empty">Every VIP replied. Nothing to escalate.</div>}
                    </div>

                    <div className="card card-pad">
                      <div className="card-head" style={{ marginBottom: 12 }}>
                        <h3 className="card-title"><Icon name="utensils" /> Dietary summary</h3>
                      </div>
                      {Object.keys(fh.dietary).length ? (
                        <div className="diet">
                          {Object.entries(fh.dietary).sort().map(([k, v]) => <span className="diet-item" key={k}>{k} <b>{v}</b></span>)}
                        </div>
                      ) : <div className="empty">No dietary requirements among attending guests.</div>}
                    </div>
                  </div>
                </div>
              )}

              {tab === "guests" && (
                <div className="card fade">
                  <div className="toolbar">
                    <div className="search">
                      <Icon name="search" size={15} />
                      <input className="input" placeholder="Search guests…" value={query} onChange={(e) => setQuery(e.target.value)} />
                    </div>
                    <div className="filters">
                      {(["ALL", "ATTENDING", "WAITLISTED", "DECLINED", "NO_REPLY"] as const).map((f) => (
                        <button key={f} className={`filter ${statusFilter === f ? "on" : ""}`} onClick={() => setStatusFilter(f)}>
                          {f === "ALL" ? "All" : STATUS_META[f].label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Guest</th><th>ID</th><th>Status</th><th>Seats</th><th>Dietary</th><th /></tr></thead>
                      <tbody>
                        {guests.map((g) => {
                          const open = openGuest === g.guest_id;
                          return [
                            <tr key={g.guest_id} className={`g-row ${open ? "open" : ""}`} onClick={() => setOpenGuest(open ? null : g.guest_id)}>
                              <td>
                                <div className="who">
                                  <span className="avatar" style={{ background: avatarColor(g.name) }}>{initials(g.name)}</span>
                                  <div><b>{g.name}</b>{g.vip && <span className="vip">VIP</span>}<span className="em">{g.email}</span></div>
                                </div>
                              </td>
                              <td className="gid">{g.guest_id}</td>
                              <td><span className={`pill ${g.status}`}>{g.status}</span></td>
                              <td className="seats">{g.seats}</td>
                              <td><div className="tags">{g.dietary.length ? g.dietary.map((d, i) => <span className="tagx" key={i}>{d}</span>) : <span className="subtle">-</span>}</div></td>
                              <td style={{ textAlign: "right" }}><span className={`chev ${open ? "open" : ""}`}><Icon name="chev" /></span></td>
                            </tr>,
                            open && (
                              <tr key={g.guest_id + "-d"} className="detail">
                                <td colSpan={6}>
                                  <div className="detail-inner">
                                    {g.replies.length ? g.replies.map((r, i) => (
                                      <div className="reply" key={i}>
                                        <span className="t">T+{r.minute}m</span>
                                        <div>
                                          <q>{r.text}</q>
                                          <div className="ai">
                                            <span className="spark"><Icon name="spark" size={13} /></span>
                                            <span className={`intent ${r.intent}`}>{r.intent.replace("_", " ")}</span>
                                            {r.intent === "attending" && <span>+{r.plus_ones ?? 0} guest{(r.plus_ones ?? 0) === 1 ? "" : "s"}</span>}
                                            <span>· {r.reason}</span>
                                          </div>
                                        </div>
                                      </div>
                                    )) : <div className="subtle">No reply received from this guest.</div>}
                                    <div className="facts">
                                      <span><Icon name="info" size={13} /> {g.note}</span>
                                      <span><Icon name="bell" size={13} /> {g.reminders_sent} reminder{g.reminders_sent === 1 ? "" : "s"}</span>
                                      {g.clarification_sent && <span><Icon name="mail" size={13} /> Clarification sent</span>}
                                      {g.do_not_contact && <span><Icon name="shield" size={13} /> Do not contact</span>}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ),
                          ];
                        })}
                        {guests.length === 0 && <tr><td colSpan={6}><div className="empty">No guests match.</div></td></tr>}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "outbox" && (
                <div className="card fade">
                  <div className="toolbar">
                    <span className="subtle">Every email the system sent, in order. Click one to read it.</span>
                    <div className="filters">
                      <button className={`filter ${typeFilter === "all" ? "on" : ""}`} onClick={() => setTypeFilter("all")}>All</button>
                      {emailTypes.map((t) => (
                        <button key={t} className={`filter ${typeFilter === t ? "on" : ""}`} onClick={() => setTypeFilter(t)}>{TYPE_LABEL[t] ?? t}</button>
                      ))}
                    </div>
                  </div>
                  <div className="timeline">
                    {outbox.map(([minute, list]) => (
                      <div className="t-group" key={minute}>
                        <span className="t-dot" />
                        <div className="t-head">
                          {minute === 0 ? "Upload" : minute === res.event?.rsvp_window_minutes ? "Window closes" : `${minute} minutes in`}
                          <span className="mono">T+{minute}m · {list.length} email{list.length === 1 ? "" : "s"}</span>
                        </div>
                        {list.map((e, i) => <MailItem key={i} e={e} />)}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ---------------- How it works ---------------- */}
        <section className="section" id="how">
          <div className="section-head">
            <h2>How it <em>works</em></h2>
            <p>Strict rules where they matter, AI only where judgement is needed.</p>
          </div>
          <div className="flow">
            {[
              { ic: "shield", t: "Check the file", d: "Missing sheet, empty list or a guest without email? The host is told, and nothing goes to guests.", tag: "Rules" },
              { ic: "send", t: "Invite & remind", d: "Every guest is invited once. Quiet guests get at most two reminders, then we stop.", tag: "Rules" },
              { ic: "spark", t: "Read replies", d: "AI turns “maybe, bringing my wife, she’s vegan” into attending, plus-ones and dietary needs.", tag: "AI", ai: true },
              { ic: "seat", t: "Seat & report", d: "VIPs first, then reply order. Overflow is waitlisted, silent VIPs are escalated, and the host gets one email.", tag: "Rules" },
            ].map((x) => (
              <div key={x.t} className={`flow-item ${x.ai ? "ai" : ""}`}>
                <span className="tag">{x.tag}</span>
                <div className="ic"><Icon name={x.ic} /></div>
                <b>{x.t}</b>
                <p>{x.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------- API ---------------- */}
        <section className="section" id="api">
          <div className="card api">
            <div>
              <h2>Built for automation</h2>
              <p>Send the same Excel file to the API and get the full result back as JSON.</p>
              <ul>
                <li><Icon name="check" size={14} /> <span><b>200</b> with the final headcount, escalations, every guest and the full outbox</span></li>
                <li><Icon name="check" size={14} /> <span><b>400</b> with clear error codes for invalid files, and nothing sent to guests</span></li>
                <li><Icon name="check" size={14} /> <span>Accepts multipart upload, the raw .xlsx body, or JSON. <a href="/api/process" style={{ color: "var(--accent)" }}>See the format →</a></span></li>
              </ul>
            </div>
            <div className="code">
              <div className="code-top">
                <span className="dots"><i /><i /><i /></span>
                <span>terminal</span>
                <button onClick={() => copy(curl.replace(/\\\n\s*/g, ""), "Command")}>Copy</button>
              </div>
              <pre>
                <span className="c"># Upload a roster and get the headcount</span>{"\n"}
                <span className="k">curl</span> -X POST \{"\n"}
                {"  "}-F <span className="s">&quot;file=@roster.xlsx&quot;</span> \{"\n"}
                {"  "}https://basilbrass-headcount.vercel.app/api/process
              </pre>
            </div>
          </div>
        </section>

        <footer className="footer">
          <span>Basil &amp; Brass Events · RSVP automation</span>
          <span style={{ display: "flex", gap: 18 }}>
            <a href="#how">How it works</a>
            <a href="#api">API</a>
            <a href="https://github.com/Anant3452/basil-brass-rsvp" target="_blank" rel="noreferrer">GitHub</a>
          </span>
        </footer>
      </main>

      {toast && <div className="toast" role="status"><Icon name="check" size={14} /> {toast}</div>}
    </>
  );
}
