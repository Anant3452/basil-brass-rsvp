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
/* Icons                                                              */
/* ------------------------------------------------------------------ */
const P: Record<string, string> = {
  upload: "M12 16V4m0 0L7 9m5-5 5 5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  sheet: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5M9 13h6M9 17h6M12 11v8",
  spark: "M12 3l1.8 4.9L19 9.7l-5.2 1.8L12 16l-1.8-4.5L5 9.7l5.2-1.8L12 3Zm6 11 .8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8L18 14Z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6 6 18",
  alert: "M12 9v4m0 4h.01M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z",
  mail: "M4 6h16a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1Zm-1 1 9 6 9-6",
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
  sun: "M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  refresh: "M20 11a8 8 0 0 0-14.9-3.9L4 9m0-5v5h5m-5 4a8 8 0 0 0 14.9 3.9L20 15m0 5v-5h-5",
};
function Icon({ name, size = 16, stroke = 1.8 }: { name: string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                */
/* ------------------------------------------------------------------ */
const SAMPLES_VALID = [
  { file: "BasilBrass_Input_Template.xlsx", title: "Official template" },
  { file: "02_full_scenario_with_replies.xlsx", title: "Full event" },
];
const SAMPLES_INVALID = [
  { file: "03_invalid_missing_event_sheet.xlsx", title: "Missing Event sheet" },
  { file: "04_invalid_empty_guest_list.xlsx", title: "Empty guest list" },
  { file: "05_invalid_guest_without_email.xlsx", title: "Guest without email" },
  { file: "06_invalid_no_host_email.xlsx", title: "No host email" },
];

const LOAD_STEPS = ["Checking the guest list", "Inviting & reminding guests", "Reading replies with AI", "Allocating seats"];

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
  const [moreOpen, setMoreOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    const saved = document.documentElement.dataset.theme;
    setTheme(saved === "light" || saved === "dark" ? saved : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }, []);
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* storage unavailable: still switch for this visit */ }
    setTheme(next);
  };

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 1800); };
  const reset = () => { setFile(null); setRes(null); setRows([]); setRepliesOpen(false); };

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    setFile(f); setRes(null); setRows([]);
  };

  async function loadSample(name: string) {
    setMoreOpen(false);
    try {
      const blob = await fetch(`/samples/${name}`).then((r) => r.blob());
      pick(new File([blob], name, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    } catch {
      flash("Couldn't load that sample");
    }
  }

  async function run() {
    if (!file || busy) return;
    setBusy(true); setRes(null); setStep(0); setTab("summary"); setOpenGuest(null); setQuery(""); setStatusFilter("ALL"); setTypeFilter("all");
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, LOAD_STEPS.length - 1)), 450);
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const clean = rows.filter((r) => r.guest_id.trim() && r.reply.trim());
      if (clean.length) fd.append("replies", JSON.stringify(clean.map((r) => ({ ...r, guest_id: r.guest_id.trim(), minutes_after_start: Number(r.minutes_after_start) || 1 }))));
      const started = Date.now();
      const r = await fetch("/api/process", { method: "POST", body: fd });
      const json = (await r.json()) as Result;
      await new Promise((ok) => setTimeout(ok, Math.max(0, 1200 - (Date.now() - started))));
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

  const s = res?.summary;
  const fh = res?.final_headcount;
  const fhEmail = res?.emails?.find((e) => e.type === "final_headcount");
  const aiName = res?.parser === "gemini" ? "Gemini" : res?.parser === "claude" ? "Claude" : res?.parser === "rules" ? "keyword rules" : null;
  const active = busy || !!res;

  /* ---------------- Composer (upload card) ---------------- */
  const composer = (
    <div className={`composer ${over ? "over" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}>
      {!file ? (
        <button className="drop-min" onClick={() => input.current?.click()}>
          <span className="drop-ic"><Icon name="upload" size={18} /></span>
          <span>
            <b>Upload guest list</b>
            <span className="subtle">Drop an .xlsx here, or click to browse</span>
          </span>
        </button>
      ) : (
        <div className="file-line">
          <span className="file-ic"><Icon name="sheet" size={18} /></span>
          <span className="file-meta">
            <b>{file.name}</b>
            <span className="subtle">{fmtSize(file.size)}</span>
          </span>
          <button className="btn btn-quiet btn-icon" aria-label="Remove file" onClick={reset}><Icon name="x" /></button>
        </div>
      )}
      <input ref={input} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />

      {repliesOpen && (
        <div className="replies">
          <p className="subtle" style={{ margin: "0 0 10px" }}>
            Type what a guest wrote back. AI works out if they&apos;re coming, who they&apos;re bringing and any dietary needs. These replace the file&apos;s Replies sheet.
          </p>
          {rows.map((r, i) => (
            <div className="reply-row" key={i}>
              <input className="input mono" value={r.guest_id} placeholder="G001" aria-label="Guest ID" onChange={(e) => setRow(i, "guest_id", e.target.value)} />
              <input className="input" type="number" min={0} value={r.minutes_after_start} aria-label="Minute received" title="Minutes after the invite" onChange={(e) => setRow(i, "minutes_after_start", e.target.value)} />
              <input className="input" value={r.reply} placeholder="Yes! Coming with my wife, she's vegan." aria-label="Reply text" onChange={(e) => setRow(i, "reply", e.target.value)} />
              <button className="btn btn-quiet btn-icon" aria-label="Remove reply" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}><Icon name="trash" size={15} /></button>
            </div>
          ))}
          <button className="link-btn" onClick={addRow}><Icon name="plus" size={14} /> Add another</button>
        </div>
      )}

      <div className="composer-foot">
        <button className="link-btn" onClick={() => (repliesOpen ? setRepliesOpen(false) : rows.length ? setRepliesOpen(true) : addRow())}>
          <Icon name={repliesOpen ? "chev" : "plus"} size={14} /> {repliesOpen ? "Hide guest replies" : `Add guest replies${rows.length ? ` (${rows.length})` : ""}`}
        </button>
        <button className="btn btn-primary" onClick={run} disabled={!file || busy}>
          {busy ? "Running…" : <>Run headcount <Icon name="arrow" size={15} /></>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <nav className="nav">
        <div className="nav-inner wide">
          <a href="/" className="logo" onClick={(e) => { e.preventDefault(); reset(); }}>
            <span className="logo-mark"><Icon name="seat" size={14} stroke={2} /></span>
            Basil &amp; Brass
          </a>
          <div className="nav-right">
            <a className="nav-link" href="https://github.com/Anant3452/basil-brass-rsvp" target="_blank" rel="noreferrer"><Icon name="github" /> GitHub</a>
            <button className="theme-btn" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Light mode" : "Dark mode"}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
            </button>
          </div>
        </div>
      </nav>

      <main>
        {/* ---------------- Landing ---------------- */}
        <section className={`narrow ${active ? "compact" : "landing"}`}>
          {!active && (
            <header className="intro">
              <h1>Get the headcount <em>right.</em></h1>
              <p>Upload an event&apos;s guest list. We invite, remind and read every reply, then give the host one final headcount.</p>
            </header>
          )}
          {composer}
          {!active && (
            <div className="samples-line">
              <span className="subtle">Try a sample:</span>
              {SAMPLES_VALID.map((x) => <button key={x.file} className="sample-link" onClick={() => loadSample(x.file)}>{x.title}</button>)}
              <span className="more">
                <button className="sample-link" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
                  Invalid file <Icon name="chev" size={13} />
                </button>
                {moreOpen && (
                  <div className="menu" onMouseLeave={() => setMoreOpen(false)}>
                    {SAMPLES_INVALID.map((x) => <button key={x.file} onClick={() => loadSample(x.file)}>{x.title}</button>)}
                  </div>
                )}
              </span>
            </div>
          )}
        </section>

        {/* ---------------- Results ---------------- */}
        {active && (
          <section className="wide results">
            {busy && (
              <div className="loading">
                {LOAD_STEPS.map((t, i) => (
                  <div key={t} className={`ld-step ${i < step ? "done" : i === step ? "active" : ""}`}>
                    <span className="ld-ic">{i < step && <Icon name="check" size={12} stroke={3} />}</span>
                    {t}
                  </div>
                ))}
              </div>
            )}

            {!busy && res && !res.ok && (
              <div className="narrow-inner">
                <div className="card">
                  <div className="err-head">
                    <div className="err-icon"><Icon name="alert" size={20} /></div>
                    <div>
                      <h2>This file needs fixing</h2>
                      <p>Nothing was sent to any guest. Fix {(res.errors?.length ?? 1) === 1 ? "this" : "these"} and upload again.</p>
                    </div>
                  </div>
                  {(res.errors ?? []).map((e, i) => (
                    <div className="issue" key={i}>
                      <span className="n">{i + 1}</span>
                      <div>
                        <div>{e.message}</div>
                        <div className="issue-code"><span>{e.code}</span>{e.sheet && <span>{e.sheet}</span>}{e.row && <span>Row {e.row}</span>}</div>
                      </div>
                    </div>
                  ))}
                  <div className="host-note">
                    <Icon name="mail" size={15} />
                    {res.host_notification?.to.includes("@")
                      ? <span>The host gets an email: <b>{res.host_notification.subject}</b> <button className="link-btn" onClick={() => copy(`Subject: ${res.host_notification!.subject}\n\n${res.host_notification!.body}`, "Email")}>Copy</button></span>
                      : <span>No valid host email in the file, so the problem is shown here only.</span>}
                  </div>
                </div>
              </div>
            )}

            {!busy && res?.ok && s && fh && (
              <>
                {res.parser_note && <div className="notice"><Icon name="info" /> {res.parser_note}</div>}

                <div className="res-top">
                  <div>
                    <div className="res-kicker"><span className="mono">{res.event?.event_id}</span>{aiName && <> · replies read by {aiName}</>}</div>
                    <h2 className="res-name">{res.event?.event_name}</h2>
                  </div>
                  <div className="big-number">
                    <b>{s.total_headcount}</b><span>of {s.capacity} seats</span>
                  </div>
                </div>

                <div className="stat-line">
                  {([["ATTENDING", s.attending], ["WAITLISTED", s.waitlisted], ["DECLINED", s.declined], ["NO_REPLY", s.no_reply]] as [Status, number][]).map(([k, v]) => (
                    <span key={k}><i className="dotc" style={{ background: STATUS_META[k].color }} /> <b>{v}</b> {STATUS_META[k].label.toLowerCase()}</span>
                  ))}
                  {s.vip_escalations > 0 && <span className="esc"><Icon name="bell" size={13} /> <b>{s.vip_escalations}</b> VIP escalation{s.vip_escalations === 1 ? "" : "s"}</span>}
                </div>

                <div className="tabs" role="tablist">
                  <button role="tab" className={`tab ${tab === "summary" ? "active" : ""}`} onClick={() => setTab("summary")}>Summary</button>
                  <button role="tab" className={`tab ${tab === "guests" ? "active" : ""}`} onClick={() => setTab("guests")}>Guests <span className="count">{res.guests?.length}</span></button>
                  <button role="tab" className={`tab ${tab === "outbox" ? "active" : ""}`} onClick={() => setTab("outbox")}>Outbox <span className="count">{res.emails?.length}</span></button>
                </div>

                {tab === "summary" && (
                  <div className="grid-2 fade">
                    <div className="mail">
                      <div className="mail-actions">
                        <div>
                          <div className="subtle" style={{ fontSize: 12 }}>To {fh.to}</div>
                          <b style={{ fontSize: 14 }}>{fh.subject}</b>
                        </div>
                        <button className="btn btn-quiet btn-sm" onClick={() => copy(`Subject: ${fh.subject}\n\n${fh.body}`, "Headcount")}><Icon name="copy" size={14} /> Copy</button>
                      </div>
                      <pre className="mail-body">{fhEmail?.body ?? fh.body}</pre>
                    </div>

                    <div className="side-stack">
                      {(res.escalations?.length ?? 0) > 0 && (
                        <div>
                          <h3 className="side-title">VIP escalations</h3>
                          {res.escalations!.map((e, i) => {
                            const g = res.guests?.find((x) => x.guest_id === e.guest_id);
                            return (
                              <div className="alert-card" key={i}>
                                <div className="ic"><Icon name="bell" size={14} /></div>
                                <div><b>{e.subject}</b><p>{g?.name ?? e.guest_id} hasn&apos;t replied. Not counted; host decides.</p></div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <div>
                        <h3 className="side-title">Dietary</h3>
                        {Object.keys(fh.dietary).length ? (
                          <div className="diet">{Object.entries(fh.dietary).sort().map(([k, v]) => <span className="diet-item" key={k}>{k} <b>{v}</b></span>)}</div>
                        ) : <p className="subtle" style={{ margin: 0 }}>No dietary requirements.</p>}
                      </div>
                    </div>
                  </div>
                )}

                {tab === "guests" && (
                  <div className="card fade">
                    <div className="toolbar">
                      <div className="search">
                        <Icon name="search" size={15} />
                        <input className="input" placeholder="Search guests" value={query} onChange={(e) => setQuery(e.target.value)} />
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
                        <thead><tr><th>Guest</th><th>Status</th><th>Seats</th><th>Dietary</th><th /></tr></thead>
                        <tbody>
                          {guests.map((g) => {
                            const open = openGuest === g.guest_id;
                            return [
                              <tr key={g.guest_id} className={`g-row ${open ? "open" : ""}`} onClick={() => setOpenGuest(open ? null : g.guest_id)}>
                                <td>
                                  <div className="who">
                                    <span className="avatar" style={{ background: avatarColor(g.name) }}>{initials(g.name)}</span>
                                    <div><b>{g.name}</b>{g.vip && <span className="vip">VIP</span>}<span className="em"><span className="mono">{g.guest_id}</span> · {g.email}</span></div>
                                  </div>
                                </td>
                                <td><span className={`pill ${g.status}`}>{g.status}</span></td>
                                <td className="seats">{g.seats}</td>
                                <td><div className="tags">{g.dietary.length ? g.dietary.map((d, i) => <span className="tagx" key={i}>{d}</span>) : <span className="subtle">-</span>}</div></td>
                                <td style={{ textAlign: "right" }}><span className={`chev ${open ? "open" : ""}`}><Icon name="chev" /></span></td>
                              </tr>,
                              open && (
                                <tr key={g.guest_id + "-d"} className="detail">
                                  <td colSpan={5}>
                                    <div className="detail-inner">
                                      {g.replies.length ? g.replies.map((r, i) => (
                                        <div className="reply" key={i}>
                                          <span className="t">T+{r.minute}m</span>
                                          <div>
                                            <q>{r.text}</q>
                                            <div className="ai">
                                              <span className="spark"><Icon name="spark" size={13} /></span>
                                              <span className={`intent ${r.intent}`}>{r.intent.replace("_", " ")}</span>
                                              {r.intent === "attending" && <span>+{r.plus_ones ?? 0}</span>}
                                              <span>· {r.reason}</span>
                                            </div>
                                          </div>
                                        </div>
                                      )) : <div className="subtle">No reply from this guest.</div>}
                                      <div className="facts">
                                        <span>{g.note}</span>
                                        <span>{g.reminders_sent} reminder{g.reminders_sent === 1 ? "" : "s"}</span>
                                        {g.clarification_sent && <span>Clarification sent</span>}
                                        {g.do_not_contact && <span>Do not contact</span>}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              ),
                            ];
                          })}
                          {guests.length === 0 && <tr><td colSpan={5}><div className="empty">No guests match.</div></td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {tab === "outbox" && (
                  <div className="card fade">
                    <div className="toolbar">
                      <span className="subtle">Every email sent, in order. Click one to read it.</span>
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
                            {minute === 0 ? "Start" : minute === res.event?.rsvp_window_minutes ? "Window closes" : `${minute} min in`}
                            <span className="mono">T+{minute}m · {list.length}</span>
                          </div>
                          {list.map((e, i) => <MailItem key={i} e={e} />)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <footer className="foot wide">
        <span>Basil &amp; Brass Events</span>
        <span><a href="/api/process">API</a> · <a href="https://github.com/Anant3452/basil-brass-rsvp" target="_blank" rel="noreferrer">GitHub</a></span>
      </footer>

      {toast && <div className="toast" role="status"><Icon name="check" size={14} /> {toast}</div>}
    </>
  );
}
