# Demo video: voiceover script

About 4 minutes. Lines in **[brackets]** are what you do on screen. Everything else is what you say. This is a guide, not a teleprompter: if a line comes out differently when you say it, keep your version.

**Before recording:** open the live app, the GitHub repo and the Vercel project in tabs. Download four files from the app's sample list: the template, `02_full_scenario`, `05_invalid_guest_without_email` and `03_invalid_missing_event_sheet`. Do one test run so Gemini is warmed up.

---

## 1. Why this exists (0:00 – 0:25)

**[Live app on screen]**

> So, Basil & Brass is an events agency in Pune. Every event, someone on the team emails the guest list, chases people who don't reply, and keeps count in a spreadsheet.
>
> And it goes wrong a lot, about one event in three. The caterer over-orders, and that's forty to sixty thousand rupees gone every time.
>
> So I built this. The host uploads the guest list, and the app handles everything: emailing guests, chasing them, reading their replies. At the end the host gets one clean headcount.

## 2. The link (0:25 – 0:35)

**[Scroll down the page slowly]**

> This is live on Vercel, no login. There are sample files here, and at the bottom there's an API, so a test script can hit it directly.

## 3. The basic template (0:35 – 1:05)

**[Upload the template → Run]**

> Let me start with the exact template from the brief. It's one guest, Neha, and she's a VIP.
>
> There are no replies in this file, so watch what happens. She gets invited at minute zero, a reminder at 15, another at 30, and that's it. Two reminders, max. Then the window closes at 45.

**[Point at the Final headcount, then the escalation]**

> She never answered, so she's NO_REPLY and doesn't count. But she's a VIP, so the host gets a separate heads-up: "ESCALATION G001". It's the host's call what to do with her.

## 4. Typing a reply (1:05 – 1:30)

**[Open "simulate guest replies" → Add reply → G001, minute 2 → type: `Yes! Coming with my two kids, one of them is vegan` → Run]**

> Now say Neha does reply, and like a normal person she writes: "Yes! Coming with my two kids, one of them is vegan."
>
> No form, no dropdowns. Gemini reads it.

**[Point at the result]**

> And it gets it right. She's coming, that's three seats, one vegan. The escalation's gone too.

## 5. A real-looking event (1:30 – 2:50)

**[Quickly show the Replies sheet in Excel, then upload `02_full_scenario` → Run]**

> Okay, something messier. Ten guests, a venue that only fits eight, and a bunch of replies written the way people actually text.

**[Scroll to the Guests table, point as you go]**

> G002 says he's bringing his wife and they're both vegetarian. So that's two seats and two vegetarians. You can actually see Gemini's reasoning right here.
>
> G005 says "maybe, let me check". That's not an answer, so the app sends her one follow-up asking for a yes or no. She comes back still unsure, so she's counted as not coming. One follow-up, no endless chasing.
>
> G007 says "please stop emailing me". Done, she never hears from us again.
>
> Now here's where it gets interesting, because we only have eight seats. G008 is a VIP, so he gets seated first. G009 wants to bring two people, but by the time we get to her there are only two seats left and she needs three. So she's waitlisted, and she gets an email that says that clearly, not a vague "we'll see". And G010 is coming alone, so he still fits.
>
> G001 and G004 are VIPs who never replied, so the host gets flagged about both.

**[Scroll up to the Final headcount email]**

> And this is what the host actually gets. One email, one line per guest, exactly in the format from the brief. Then the total, seven out of eight, and the dietary counts underneath.

**[Expand the outbox]**

> If you want to see everything, here's every email it sent, all 26 of them. And notice there's nothing to the caterer. The app only talks to guests and the host.

## 6. Breaking it on purpose (2:50 – 3:20)

**[Upload `05_invalid_guest_without_email` → Run]**

> Now let me try to break it. In this file one guest has no email address.
>
> It doesn't crash. It tells you exactly which row is the problem, writes the host an email about it, and doesn't send a single email to the guests.

**[Upload `03_invalid_missing_event_sheet` → Run]**

> And here the whole Event sheet is missing. Same thing: a clear message, nothing goes out, and the app keeps running.

## 7. How it's put together (3:20 – 4:00)

**[Open COMPONENT_MAP.md]**

> Quickly, how it works. The upload goes through a checker first, and nothing gets sent unless the file makes sense. That's kept separate from the AI.
>
> Gemini only does the part that needs judgement: reading people's replies. If Gemini ever goes down, a simple keyword backup takes over, so you still get an answer.
>
> Then the app handles the timing, the seats, the waitlist and the escalations. The last step is a person. The host reads the headcount and decides before anything goes to the caterer.

**[Show GitHub, then Vercel]**

> The code's all on GitHub, and Vercel deploys straight from it, so what you see live is exactly what's in the repo.
>
> That's it. Thanks for watching!

---

### Tips
- Don't read word for word. Glance at the section, then say it your way. It'll sound much more natural.
- Pause a beat after each click so the screen catches up. If Gemini takes a second, just say "give it a sec…"
- A small stumble is fine. You don't need to re-record for it.
- Only use the reply editor on the template file. It replaces the Replies sheet in whatever file you upload.
- Upload as YouTube **Unlisted** or Drive **"Anyone with the link"**, then test the link in a private window.
