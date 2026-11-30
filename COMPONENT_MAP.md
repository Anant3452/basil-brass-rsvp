# Component Map: Basil & Brass RSVP system

**PDF version:** [Component_Map_BasilBrass.pdf](Component_Map_BasilBrass.pdf) (A3 landscape, 2 pages).

Columns are stages; rows are actors. Each box is a step; follow the arrows (→) from trigger to output.

| Actor (role) | 1. Trigger | 2. Input | 3. Context | 4. Processing (check / filter) | 5. AI (creates) | 6. Output |
|---|---|---|---|---|---|---|
| **Event host** (uploads list, makes VIP calls) | **[H1]** Uploads roster .xlsx → W1 | | | | | **[H2] HUMAN REVIEW GATE:** reads Final headcount + escalations, decides on VIPs, forwards headcount to caterer |
| **Web app** (Next.js on Vercel: receives file, shows results) | | **[W1]** Reads Guests + Event (+ Replies) sheets → P1 | | | | **[W2]** Shows headcount, escalations, guest table, outbox → H2 |
| **Validator** (lib/roster.ts: checks the file) | | | | **[P1]** Sheets present? guests > 0? every guest has an email? host email valid? capacity/gap/window > 0? ✗ → error email to host, **0 guest emails** · ✓ → E1 | | |
| **RSVP engine** (lib/engine.ts: virtual clock, rules) | | **[E1]** T+0: send invites to all guests → G1 | **[C1]** Event rules: capacity, reminder gap, window, VIP flags, reply order, do-not-contact list, clarification sent? | **[E2]** Reminders at gap ×1, ×2 (never to replied/declined/opted-out) · **[E3]** Unclear → one clarification · still unclear → not attending · **[E4]** At close: seat allocation VIPs first, then reply order; overflow → WAITLISTED; silent VIP → NO_REPLY | | **[E5]** Emails: confirmations, waitlist notices, `[EV] ESCALATION [Gxxx]`, `[EV] Final headcount` → W2 / host |
| **Guests** (reply by email in own words) | | **[G1]** Free-text replies ("will bring my wife", "maybe") → A1 | | | | Receive invite / reminder / clarification / confirmation / waitlist |
| **Google Gemini** (gemini-3.5-flash-lite: reads replies) | | | **[C2]** System prompt: definitions of attending / declined / unclear / opt-out, plus-one counting, dietary labels; reply treated as data | | **[A1]** Structured JSON per reply: intent, plus_ones, dietary[], do_not_contact → E3/E4 | |
| **Keyword fallback** (lib/interpret.ts: backup when AI fails) | | | | **[F1]** If no API key / error / refusal → regex rules give the same JSON shape → E3/E4 | | |

**Flow:** H1 → W1 → P1 → (✗ error email to host, stop) / (✓) → E1 → G1 → A1 (or F1) using context C1 + C2 → E2/E3 → E4 → E5 → W2 → **H2 (human review gate)**.

- **Context sources:** C1 (event sheet rules + guest state) and C2 (prompt with definitions) feed the AI and engine.
- **Processing vs AI:** P1, E2–E4 and F1 check/filter/allocate; only A1 *creates* (interprets language).
- **Human gate:** H2. The system never contacts the caterer; the host reviews and decides.

```mermaid
flowchart LR
  H1[Host uploads xlsx] --> W1[Web app reads sheets] --> P1{Validator}
  P1 -- invalid --> X[Error email to host, nothing to guests]
  P1 -- valid --> E1[Invite all guests]
  E1 --> G1[Guest free-text replies]
  G1 --> A1[Gemini: intent, plus-ones, dietary]
  A1 -. fails .-> F1[Keyword fallback]
  C2[(Prompt definitions)] --> A1
  C1[(Event rules + guest state)] --> E2
  A1 --> E2[Reminders x2 / one clarification]
  F1 --> E2
  E2 --> E4[Window closes: allocate seats VIP first, waitlist overflow]
  E4 --> E5[Final headcount + ESCALATION emails]
  E5 --> H2[[Host review gate]]
```
