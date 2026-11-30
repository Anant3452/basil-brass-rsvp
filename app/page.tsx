"use client";

import { useRef, useState } from "react";

type Status = "ATTENDING" | "DECLINED" | "WAITLISTED" | "NO_REPLY";
interface Email { minute: number; at: string; to: string; subject: string; body: string; type: string; guest_id?: string }
interface Issue { code: string; message: string; sheet?: string; row?: number }
interface GuestOut {
  guest_id: string; name: string; email: string; vip: boolean; status: Status; seats: number; plus_ones: number;
  dietary: string[]; note: string; reminders_sent: number; clarification_sent: boolean; do_not_contact: boolean;
  replies: { minute: number; text: string; intent: string; reason: string; counted: boolean }[];
}
interface Result {
  ok: boolean; message?: string; errors?: Issue[]; warnings?: Issue[]; host_notification?: Email | null;
  event?: { event_id: string; event_name: string; venue_capacity: number; host_email: string; reminder_gap_minutes: number; rsvp_window_minutes: number };
  final_headcount?: { subject: string; to: string; body: string; total_headcount: number; dietary: Record<string, number> };
  escalations?: Email[]; emails?: Email[]; guests?: GuestOut[]; parser?: string; model?: string; parser_note?: string;
  summary?: { capacity: number; total_headcount: number; seats_left: number; attending: number; declined: number; waitlisted: number; no_reply: number; vip_escalations: number; emails_sent: number };
}
interface ReplyRow { guest_id: string; minutes_after_start: string; reply: string }

const SAMPLES = [
  ["BasilBrass_Input_Template.xlsx", "Official template (1 VIP guest, no replies)"],
  ["02_full_scenario_with_replies.xlsx", "Full scenario: 10 guests, capacity 8, replies sheet"],
  ["03_invalid_missing_event_sheet.xlsx", "Invalid: missing Event sheet"],
  ["04_invalid_empty_guest_list.xlsx", "Invalid: empty guest list"],
  ["05_invalid_guest_without_email.xlsx", "Invalid: guest with no email"],
  ["06_invalid_no_host_email.xlsx", "Invalid: no host email"],
];

function EmailCard({ e }: { e: Email }) {
  return (
    <div className="email">
      <header>
        <span><b>{e.subject}</b></span>
        <span className="muted">to {e.to} · T+{e.minute} min</span>
      </header>
      <pre>{e.body}</pre>
    </div>
  );
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [rows, setRows] = useState<ReplyRow[]>([]);
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function run() {
    if (!file) return;
    setBusy(true);
    setRes(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const clean = rows.filter((r) => r.guest_id.trim() && r.reply.trim());
      if (clean.length) fd.append("replies", JSON.stringify(clean.map((r) => ({ ...r, minutes_after_start: Number(r.minutes_after_start) || 1 }))));
      const r = await fetch("/api/process", { method: "POST", body: fd });
      setRes(await r.json());
    } catch {
      setRes({ ok: false, message: "Could not reach the server. Please try again.", errors: [{ code: "NETWORK", message: "Could not reach the server. Please try again." }] });
    } finally {
      setBusy(false);
    }
  }

  const pick = (f: File | undefined | null) => {
    if (f) { setFile(f); setRes(null); }
  };
  const setRow = (i: number, k: keyof ReplyRow, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  return (
    <main className="wrap">
      <div className="brand">Basil &amp; Brass Events</div>
      <h1>RSVP &amp; Final Headcount</h1>
      <p className="sub">
        Upload one event&apos;s guest list. The system emails every guest, sends reminders, asks for clarification on vague replies,
        allocates seats (VIPs first, then in reply order), waitlists overflow, escalates silent VIPs, and sends the host one
        <b> Final headcount</b> email with a dietary summary. It talks only to guests and the host, never to the caterer.
      </p>

      <div className="grid2">
        <section className="card">
          <h2>1. Upload roster (.xlsx)</h2>
          <div
            className={`drop ${over ? "over" : ""}`}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
          >
            <strong>{file ? file.name : "Drop the guest list here or click to choose"}</strong>
            <span className="muted small">Sheets: Guests (guest_id, name, email, vip) · Event (event_id, event_name, venue_capacity, host_email, reminder_gap_minutes, rsvp_window_minutes) · optional Replies</span>
            <input ref={input} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </div>

          <details style={{ marginTop: 16 }}>
            <summary>2. Optional: simulate guest replies ({rows.length})</summary>
            <p className="muted small">
              Guests answer in their own words; the AI (Gemini) reads each reply. Add replies here (or in a &quot;Replies&quot; sheet with guest_id, minutes_after_start, reply).
              Rows added here replace the sheet&apos;s replies. A guest can reply more than once (e.g. answering a clarification).
            </p>
            {rows.length > 0 && (
              <div className="scroll">
                <table>
                  <thead><tr><th style={{ width: 90 }}>Guest ID</th><th style={{ width: 90 }}>Minute</th><th>Reply text</th><th /></tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td><input type="text" value={r.guest_id} placeholder="G001" onChange={(e) => setRow(i, "guest_id", e.target.value)} /></td>
                        <td><input type="number" min={0} value={r.minutes_after_start} onChange={(e) => setRow(i, "minutes_after_start", e.target.value)} /></td>
                        <td><input type="text" value={r.reply} placeholder="Yes, will bring my wife. She's vegan." onChange={(e) => setRow(i, "reply", e.target.value)} /></td>
                        <td><button className="btn-ghost" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>✕</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <button className="btn-ghost" style={{ marginTop: 8 }} onClick={() => setRows((rs) => [...rs, { guest_id: "", minutes_after_start: String(5 + rs.length * 3), reply: "" }])}>+ Add reply</button>
          </details>

          <div className="row" style={{ marginTop: 18 }}>
            <button onClick={run} disabled={!file || busy}>{busy ? "Processing…" : "Run RSVP process"}</button>
            {file && <button className="btn-ghost" onClick={() => { setFile(null); setRes(null); }}>Clear</button>}
          </div>
        </section>

        <section className="card">
          <h2>Sample files</h2>
          <ul className="samples">
            {SAMPLES.map(([f, d]) => (
              <li key={f}><a href={`/samples/${f}`} download>{f}</a><br /><span className="muted small">{d}</span></li>
            ))}
          </ul>
          <h3 style={{ marginTop: 16 }}>How it flows</h3>
          <div className="flow">
            <span>Upload</span><span>Validate</span><span>Invite all</span><span>Reminders ×2</span><span>AI reads replies</span><span>Clarify once</span><span>Allocate seats</span><span>Escalate VIPs</span><span>Final headcount</span>
          </div>
        </section>
      </div>

      {res && !res.ok && (
        <section className="card">
          <div className="banner err">✕ The roster could not be processed. Nothing was sent to any guest.</div>
          <h2>What&apos;s wrong</h2>
          <ul>{(res.errors ?? []).map((e, i) => <li key={i}><b>{e.code}</b>: {e.message}{e.row ? <span className="muted"> (sheet {e.sheet}, row {e.row})</span> : null}</li>)}</ul>
          {(res.warnings?.length ?? 0) > 0 && <><h3>Also check</h3><ul>{res.warnings!.map((w, i) => <li key={i} className="muted">{w.message}</li>)}</ul></>}
          <h3 style={{ marginTop: 14 }}>Email to the host</h3>
          {res.host_notification ? <EmailCard e={res.host_notification} /> : <p className="muted">No valid host email in the file, so the problem is shown here only.</p>}
        </section>
      )}

      {res?.ok && res.summary && res.final_headcount && (
        <>
          <div className="banner ok">
            ✓ {res.event?.event_id} · {res.event?.event_name}: window closed after {res.event?.rsvp_window_minutes} min (simulated). {res.summary.emails_sent} emails sent.
            {" "}Replies read by: {res.parser === "gemini" ? `Google Gemini (${res.model})` : res.parser === "claude" ? "Claude" : res.parser === "rules" ? "keyword rules (fallback)" : "n/a (no replies)"}.
          </div>
          {res.parser_note && <div className="banner warn">{res.parser_note}</div>}
          {(res.warnings?.length ?? 0) > 0 && <div className="banner warn">{res.warnings!.map((w) => w.message).join(" · ")}</div>}

          <div className="stats">
            <div className="stat"><b>{res.summary.total_headcount}</b><span>Headcount / {res.summary.capacity}</span></div>
            <div className="stat"><b>{res.summary.attending}</b><span>Attending</span></div>
            <div className="stat"><b>{res.summary.declined}</b><span>Declined</span></div>
            <div className="stat"><b>{res.summary.waitlisted}</b><span>Waitlisted</span></div>
            <div className="stat"><b>{res.summary.no_reply}</b><span>No reply</span></div>
            <div className="stat"><b>{res.summary.vip_escalations}</b><span>VIP escalations</span></div>
          </div>

          <div className="grid2">
            <section className="card">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2 style={{ margin: 0 }}>Final headcount email</h2>
                <button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(`Subject: ${res.final_headcount!.subject}\n\n${res.final_headcount!.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</button>
              </div>
              <p className="muted small">To {res.final_headcount.to} · Subject <b>{res.final_headcount.subject}</b></p>
              <pre>{res.final_headcount.body}</pre>
            </section>
            <section className="card">
              <h2>Escalations ({res.escalations?.length ?? 0})</h2>
              {res.escalations?.length ? res.escalations.map((e, i) => <EmailCard key={i} e={e} />) : <p className="muted">No VIP was left without a reply.</p>}
            </section>
          </div>

          <section className="card">
            <h2>Guests</h2>
            <div className="scroll">
              <table>
                <thead><tr><th>ID</th><th>Guest</th><th>Status</th><th>Seats</th><th>Dietary</th><th>What happened</th></tr></thead>
                <tbody>
                  {res.guests!.map((g) => (
                    <tr key={g.guest_id}>
                      <td><b>{g.guest_id}</b></td>
                      <td>{g.name}{g.vip && <span className="vip">VIP</span>}<br /><span className="muted small">{g.email}</span></td>
                      <td><span className={`pill ${g.status}`}>{g.status}</span></td>
                      <td>{g.seats}</td>
                      <td>{g.dietary.join(", ") || <span className="muted">-</span>}</td>
                      <td className="small">
                        {g.note}
                        <span className="muted"> · {g.reminders_sent} reminder(s){g.clarification_sent ? " · clarification sent" : ""}{g.do_not_contact ? " · do not contact" : ""}</span>
                        {g.replies.map((r, i) => (
                          <div key={i} className="muted">T+{r.minute}: “{r.text}” → <b>{r.intent}</b> ({r.reason})</div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <details>
              <summary>Full outbox: every email the system sent ({res.emails?.length})</summary>
              <div style={{ marginTop: 12 }}>{res.emails!.map((e, i) => <EmailCard key={i} e={e} />)}</div>
            </details>
          </section>
        </>
      )}

      <section className="card small">
        <h3>API (for automated testing)</h3>
        <pre>{`curl -X POST -F "file=@roster.xlsx" https://<this-site>/api/process`}</pre>
        <p className="muted">Returns JSON. HTTP 200 with <code>final_headcount</code>, <code>escalations</code>, <code>emails</code>, <code>guests</code> for valid rosters; HTTP 400 with <code>errors</code> and the host notification for invalid ones. <a href="/api/process">GET /api/process</a> describes the format.</p>
      </section>
    </main>
  );
}
