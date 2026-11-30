// Generates example rosters in public/samples (valid + invalid) in the official template format.
import ExcelJS from "exceljs";
import fs from "node:fs";

const OUT = "public/samples";
fs.mkdirSync(OUT, { recursive: true });

const GUEST_HEAD = ["guest_id", "name", "email", "vip"];
const EVENT_HEAD = ["event_id", "event_name", "venue_capacity", "host_email", "reminder_gap_minutes", "rsvp_window_minutes"];
const REPLY_HEAD = ["guest_id", "minutes_after_start", "reply"];

async function make(name, { guests, event, replies, skip = [] }) {
  const wb = new ExcelJS.Workbook();
  const add = (title, head, rows) => {
    if (skip.includes(title)) return;
    const ws = wb.addWorksheet(title);
    ws.addRow(head).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((c) => (c.width = 24));
  };
  add("Guests", GUEST_HEAD, guests);
  add("Event", EVENT_HEAD, event ? [event] : []);
  if (replies) add("Replies", REPLY_HEAD, replies);
  await wb.xlsx.writeFile(`${OUT}/${name}`);
  console.log("wrote", name);
}

const EV = ["EV-01", "Annual Client Dinner", 60, "host@example.com", 15, 45];

await make("01_template_example.xlsx", { guests: [["G001", "Neha Joshi", "neha.joshi@example.com", "Yes"]], event: EV });

await make("02_full_scenario_with_replies.xlsx", {
  guests: [
    ["G001", "Neha Joshi", "neha.joshi@example.com", "Yes"],
    ["G002", "Rahul Mehta", "rahul.mehta@example.com", "No"],
    ["G003", "Priya Nair", "priya.nair@example.com", "No"],
    ["G004", "Arjun Kapoor", "arjun.kapoor@example.com", "Yes"],
    ["G005", "Sneha Kulkarni", "sneha.k@example.com", "No"],
    ["G006", "Vikram Rao", "vikram.rao@example.com", "No"],
    ["G007", "Ananya Iyer", "ananya.iyer@example.com", "No"],
    ["G008", "Karan Shah", "karan.shah@example.com", "Yes"],
    ["G009", "Meera Desai", "meera.desai@example.com", "No"],
    ["G010", "Rohan Gupta", "rohan.gupta@example.com", "No"],
  ],
  event: ["EV-02", "Q4 Partner Offsite", 8, "host@basilbrass.example", 15, 45],
  replies: [
    ["G002", 3, "Yes, I'll be there and will bring my wife. We're both vegetarian."],
    ["G003", 5, "Sorry, can't make it this time."],
    ["G005", 6, "Maybe, let me check my calendar."],
    ["G006", 8, "Count me in! Bringing two colleagues. One of them is Jain."],
    ["G007", 10, "Please stop emailing me."],
    ["G008", 20, "Yes, coming. Gluten-free please."],
    ["G009", 22, "Yes! Coming with my husband and my son."],
    ["G005", 25, "Still not sure, might be travelling."],
    ["G010", 30, "Yes I will attend, just me."],
  ],
});

await make("03_invalid_missing_event_sheet.xlsx", { guests: [["G001", "Neha Joshi", "neha.joshi@example.com", "Yes"]], event: EV, skip: ["Event"] });
await make("04_invalid_empty_guest_list.xlsx", { guests: [], event: EV });
await make("05_invalid_guest_without_email.xlsx", {
  guests: [["G001", "Neha Joshi", "neha.joshi@example.com", "Yes"], ["G002", "Rahul Mehta", "", "No"]],
  event: EV,
});
await make("06_invalid_no_host_email.xlsx", {
  guests: [["G001", "Neha Joshi", "neha.joshi@example.com", "Yes"]],
  event: ["EV-01", "Annual Client Dinner", 60, "", 15, 45],
});
