# Basil & Brass Events: RSVP & Final Headcount

Upload one event's guest list (Excel). The system runs the whole RSVP process and gives the host a reliable **Final headcount** and dietary summary, with no executive chasing guests.

**Live app:** https://basilbrass-headcount.vercel.app · **Repo:** https://github.com/Anant3452/basil-brass-rsvp  ·  **API:** `POST /api/process`

## What it does

1. **Validates the roster.** Missing sheet, empty guest list, guest without an email, missing or invalid host email, bad capacity, duplicate IDs. If anything is wrong the host is told exactly what to fix, and **nothing goes to guests**.
2. **Invites every guest once** and asks: are you coming, are you bringing anyone, any dietary requirements?
3. **Reminds** guests who haven't replied after `reminder_gap_minutes`, **at most twice**, and only before the window closes.
4. **Reads free-text replies with Google Gemini** (`gemini-3.5-flash-lite` when available, otherwise the newest Flash model the key can use; JSON response schema; Claude is supported as an alternative): attending / declined / unclear / opt-out, number of plus-ones, and dietary requirements per person. If the API is unavailable, a keyword-rules parser takes over so the app never stops.
5. **Unclear replies** ("maybe, let me check") get **one** clarification email. Still unclear, or no answer, means counted as not attending.
6. **Never emails** a guest again once they decline or ask to be left alone.
7. **When the window closes** (`rsvp_window_minutes`) it allocates seats: guests plus their plus-ones must fit `venue_capacity`. **VIPs first**, then everyone else **in the order they replied**. A party that doesn't fit is **WAITLISTED** and told clearly.
8. **A VIP with no reply** is left out of the headcount and the host gets a separate `[EV] ESCALATION [Gxxx]` email straight away.
9. **The host gets one email**, `[EV-01] Final headcount`:

```
G001 | ATTENDING | 2
G002 | DECLINED | 0
G003 | WAITLISTED | 0
G004 | NO_REPLY | 0

Total headcount (including plus-ones): 2

Dietary requirements:
Vegetarian: 2
```

Every subject starts with the event ID (`[EV-01] ...`). The system talks only to guests and the host, **never the caterer**.

## Input format

Excel workbook (see `public/samples/BasilBrass_Input_Template.xlsx`):

| Sheet | Columns |
|---|---|
| `Guests` | `guest_id`, `name`, `email`, `vip` (Yes/No) |
| `Event` (1 row) | `event_id`, `event_name`, `venue_capacity`, `host_email`, `reminder_gap_minutes`, `rsvp_window_minutes` |
| `Replies` *(optional, for simulation)* | `guest_id`, `minutes_after_start`, `reply` |

Time is **simulated**: the app runs the full timeline (T+0 invites → reminders → replies → close) instantly on a virtual clock and returns the complete outbox. Guest replies come from the optional `Replies` sheet or the reply editor in the UI. With no replies, every guest ends as `NO_REPLY` and silent VIPs are escalated, which is exactly what the brief says should happen.

## API

```bash
curl -X POST -F "file=@roster.xlsx" https://basilbrass-headcount.vercel.app/api/process
```

Also accepts the raw `.xlsx` as the request body, or JSON `{guests:[...], event:{...}, replies:[...]}`.

- **200** `{ ok: true, final_headcount: {subject, to, body, lines, total_headcount, dietary}, final_headcount_text, escalations: [...], emails: [...], guests: [...], summary, warnings, parser }`
- **400** `{ ok: false, error: "INVALID_ROSTER", errors: [{code, message, sheet, row}], host_notification: {subject, body}, guests_emailed: 0 }`

Error codes: `MISSING_GUESTS_SHEET`, `MISSING_EVENT_SHEET`, `EMPTY_GUEST_LIST`, `EMPTY_EVENT_SHEET`, `MISSING_GUEST_EMAIL`, `INVALID_GUEST_EMAIL`, `MISSING_GUEST_ID`, `DUPLICATE_GUEST_ID`, `MISSING_HOST_EMAIL`, `INVALID_HOST_EMAIL`, `MISSING_EVENT_ID`, `INVALID_CAPACITY`, `INVALID_REMINDER_GAP`, `INVALID_RSVP_WINDOW`, `UNREADABLE_FILE`, `NO_FILE`, `BAD_JSON`.

## Run locally

```bash
npm install
npm run samples   # regenerate sample files
npm test          # run every sample through the engine
npm run dev       # http://localhost:3000
```

Set `GEMINI_API_KEY` (free key from https://aistudio.google.com/apikey) locally in `.env.local`, or in Vercel → Settings → Environment Variables, so Gemini reads replies. Optional: `GEMINI_MODEL` to pick another model. If no Gemini key is set, `ANTHROPIC_API_KEY` (Claude) is used; with neither, or if the AI call fails, the keyword parser takes over.

## Code map

| File | Role |
|---|---|
| `app/page.tsx` | Upload UI, reply editor, results (final headcount, escalations, guests, outbox) |
| `app/api/process/route.ts` | API endpoint: accepts multipart / raw xlsx / JSON |
| `lib/roster.ts` | Reads the Excel file and validates it (processing: check/filter) |
| `lib/interpret.ts` | Gemini (or Claude) reply interpretation + keyword fallback (AI) |
| `lib/engine.ts` | RSVP timeline: invites, reminders, clarification, seat allocation, waitlist, escalation, final email |
| `lib/run.ts` | Orchestrates validate → interpret → simulate |

See [COMPONENT_MAP.md](COMPONENT_MAP.md) for the system diagram.
