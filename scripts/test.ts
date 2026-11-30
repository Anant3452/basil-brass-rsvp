// Runs every sample through the engine (no server needed). Usage: npm test
import fs from "node:fs";
import { runFromWorkbook } from "../lib/run.ts";

for (const f of fs.readdirSync("public/samples").filter((f) => f.endsWith(".xlsx")).sort()) {
  const res = await runFromWorkbook(fs.readFileSync(`public/samples/${f}`));
  console.log(`\n===== ${f} -> ok=${res.ok}`);
  if (res.ok) {
    console.log(`parser=${res.parser} ${res.parser_note ?? ""}`);
    console.log(res.final_headcount.subject + "\n" + res.final_headcount_text);
    console.log("escalations:", res.escalations.map((e) => e.subject));
    console.log("emails:", res.emails.map((e) => `${e.minute}m ${e.type}->${e.guest_id ?? e.to}`).join(", "));
    for (const g of res.guests) console.log(`  ${g.guest_id} ${g.status} ${g.seats} :: ${g.note}`);
  } else {
    console.log(res.errors.map((e) => `${e.code}: ${e.message}`).join("\n"));
    console.log("host email:", res.host_notification?.subject ?? "(none - no valid host email)");
  }
}
const bad = await runFromWorkbook(Buffer.from("this is not excel"));
console.log("\n===== garbage file -> ok=" + bad.ok, bad.ok ? "" : bad.errors[0].code);
