# Demo video: voiceover script

**Length:** about 4 minutes (roughly 520 words at a relaxed pace).
**Before you hit record:**
- Open these tabs: the live app (https://basilbrass-headcount.vercel.app), the GitHub repo, the Vercel project, and `COMPONENT_MAP.md` on GitHub.
- Download `BasilBrass_Input_Template.xlsx`, `02_full_scenario_with_replies.xlsx`, `05_invalid_guest_without_email.xlsx` and `03_invalid_missing_event_sheet.xlsx` from the app's Sample files panel.
- Do one test run so Gemini is warmed up.

Lines in **[brackets]** are what to do on screen. Everything else is what you say. Rephrase freely so it sounds like you.

---

## 1. The problem (0:00 – 0:25)

**[Live app on screen, top of page]**

> Hi, I'm Anant. This is my mid-term build for Basil & Brass Events, an events agency in Pune.
> For every event, someone emails the guest list, chases people who haven't replied, and keeps a tally in a spreadsheet. About one event in three ends up with the wrong headcount, and the caterer over-orders, which costs the agency forty to sixty thousand rupees each time.
> My app fixes that. The host uploads the guest list and gets back a reliable final headcount and dietary summary, and nobody on the team has to chase a single guest.

## 2. The live link (0:25 – 0:35)

**[Point at the address bar, scroll slowly over the page]**

> This is the live app on Vercel. It opens straight away with no login. On the right are sample files, and at the bottom is the API that an automated test can call directly.

## 3. The official template (0:35 – 1:05)

**[Upload `BasilBrass_Input_Template.xlsx` → Run RSVP process]**

> First, the exact template from the brief: one guest, Neha, who is a VIP, at an event with a 15-minute reminder gap and a 45-minute RSVP window.
> There are no replies in this file, so the system does what the brief says. It invites her at minute zero, sends two reminders at minute 15 and minute 30 (never more than two), and closes the window at 45.

**[Point at the Final headcount email, then the Escalation card]**

> She never replied, so she shows as NO_REPLY with zero seats and isn't counted. Because she's a VIP, the host also gets a separate email with the subject "ESCALATION G001". Every subject starts with the event ID in square brackets.

## 4. Adding a reply live (1:05 – 1:30)

**[Open "Optional: simulate guest replies" → Add reply → G001, minute 2, type: `Yes! Coming with my two kids, one of them is vegan` → Run]**

> Guests answer in their own words, so let me type a reply as Neha: "Yes, coming with my two kids, one of them is vegan."
> Google Gemini reads that reply. It works out that she's attending, bringing two extra people, and that one person is vegan.

**[Point at the banner "Replies read by: Google Gemini", then the headcount]**

> Now she's ATTENDING with 3 seats, Vegan is counted once, and there's no escalation.

## 5. The full scenario (1:30 – 2:50)

**[Briefly open `02_full_scenario_with_replies.xlsx` in Excel and show the Replies sheet, then upload it to the app → Run]**

> Now a realistic event: ten guests, a venue that holds only eight people, and a Replies sheet with messages written the way people actually write.

**[Scroll down to the Guests table, pointing at each row as you mention it]**

> G002 said "I'll be there and will bring my wife, we're both vegetarian". That's 2 seats and two vegetarians. Gemini's reasoning is shown right in the table.
> G005 said "Maybe, let me check my calendar". That's unclear, so the system sent exactly one clarification email. Their second reply was still unsure, so they're counted as not attending.
> G007 said "Please stop emailing me", so they're never contacted again.
> Now capacity. G008 is a VIP, so they're seated first. G009 wants to bring two people, a party of three, but by then only two seats are left. So G009 is WAITLISTED and gets an email saying clearly that they don't have a seat yet. G010 is coming alone and still fits.
> G001 and G004 are VIPs who never replied, so the host gets two escalation emails.

**[Scroll up to the Final headcount email]**

> And here's the one email the host gets: one line per guest in exactly the format from the brief, ID, status and seats, then the total headcount including plus-ones, 7 out of 8, and a count of each dietary requirement.

**[Expand "Full outbox"]**

> The full outbox shows every email the system sent, all 26, with timings. Notice it talks only to guests and the host. It never contacts the caterer.

## 6. Bad input (2:50 – 3:20)

**[Upload `05_invalid_guest_without_email.xlsx` → Run]**

> What if the file is wrong? Here one guest has no email address. The app says exactly what's wrong and which row, drafts an email to the host, and sends nothing to any guest.

**[Upload `03_invalid_missing_event_sheet.xlsx` → Run]**

> Here the Event sheet is missing entirely. There's no host email to write to, so the error is shown on screen. The app never crashes. It returns a clear error and keeps running.

## 7. How it's built (3:20 – 4:00)

**[Open COMPONENT_MAP.md on GitHub]**

> Here's how it fits together. The host's upload goes to a validator that checks the file before anything is sent. That's processing, and it's kept separate from the AI step. Gemini reads each free-text reply and returns structured data: whether they're coming, how many extra people, and dietary needs. If Gemini is ever unavailable, a keyword-based fallback takes over, so the app always gives an answer. The engine then handles reminders, clarifications, seat allocation, the waitlist and escalations. The human review gate is the host, who reads the final headcount and makes the call on VIPs before anything goes to the caterer.

**[Switch to the GitHub repo, then the Vercel project]**

> The full code is in this public GitHub repo, and Vercel deploys automatically from it, so the live app always runs the same code. Thanks for watching.

---

### Recording tips
- Talk a little slower than feels natural, and pause for a second after each click so the screen catches up.
- If Gemini takes a few seconds, fill the gap: "Gemini is reading the replies now…"
- Use the replies editor only on the template file. Rows you add there replace the Replies sheet in whatever file you upload.
- Upload as **YouTube → Unlisted** or **Google Drive → Anyone with the link can view**, then open the link in a private window to check it plays.
