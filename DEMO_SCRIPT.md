# Demo video script (about 3–4 minutes, record your screen + your voice)

Use QuickTime → File → New Screen Recording (or Loom). Upload to YouTube as **Unlisted** or Google Drive as **Anyone with the link can view**.

1. **Problem (20s).** "Basil & Brass loses ₹40–60k when the headcount is wrong. This app takes the guest list and returns a reliable final headcount and dietary summary, with nobody chasing guests."
2. **Open the live link (10s).** Show the Vercel URL loading with no login.
3. **Official template (30s).** Download `BasilBrass_Input_Template.xlsx`, upload, run. Point out: invite at T+0, 2 reminders at 15 and 30 min, window closes at 45. G001 is a VIP who didn't reply, so `NO_REPLY | 0` and a separate `[EV-01] ESCALATION [G001]` email.
4. **Full scenario (90s).** Click the sample link for `02_full_scenario_with_replies.xlsx` and open it in Excel first to show the Replies sheet. Run and walk through:
   - G002 "will bring my wife, both vegetarian" → ATTENDING 2, Vegetarian ×2 (AI reading natural language)
   - G005 "maybe" → clarification email → still unsure → counted as not attending
   - G007 "stop emailing me" → never emailed again
   - Capacity 8: VIP G008 seated first; G009 (party of 3) doesn't fit → WAITLISTED + waitlist email; G010 (1) still fits
   - G001/G004 VIPs silent → escalations
   - Final headcount email: exact line format, total, dietary counts; every subject starts with [EV-02]
5. **Add a reply live (20s).** Click "+ Add guest replies" and type `G001, 2, "Yes! coming with 2 kids, one is vegan"`, run again, and show G001 now ATTENDING 3.
6. **Errors (30s).** Click the sample link for `05_invalid_guest_without_email.xlsx` and `03_invalid_missing_event_sheet.xlsx`: a clear error, the host notification email, and 0 guest emails sent.
7. **Architecture (30s).** Show COMPONENT_MAP.md: validator (processing) is separate from Gemini (AI), keyword fallback, human review gate. Show the GitHub repo and the Vercel deployment.
