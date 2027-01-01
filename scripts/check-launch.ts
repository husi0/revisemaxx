// Says what is left to do before the accounts site can go live: npm run check:launch
import { launchProblems } from "../src/lib/launch";

const { stop, warn } = launchProblems(process.env);
for (const w of warn) console.log(`Note: ${w}`);
for (const s of stop) console.log(`Fix:  ${s}`);
console.log(stop.length ? `\n${stop.length} thing${stop.length > 1 ? "s" : ""} to fix before going live.` : "\nReady to go live.");
process.exitCode = stop.length ? 1 : 0;
