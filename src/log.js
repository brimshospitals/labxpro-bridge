// Daily log files (logs/bridge-YYYY-MM-DD.log) and the raw analyzer log used to set up a new machine.
import fs from "node:fs";
import path from "node:path";

let dir = "logs";
export function setLogDir(d) { dir = d; fs.mkdirSync(dir, { recursive: true }); }

const day = () => new Date().toISOString().slice(0, 10);
function write(file, line) {
  try { fs.appendFileSync(path.join(dir, file), `${line}\n`); } catch { /* never stop the bridge for a log */ }
}

export function log(level, ...parts) {
  const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} ${parts.map((p) => (p instanceof Error ? p.message : typeof p === "string" ? p : JSON.stringify(p))).join(" ")}`;
  if (level === "error") console.error(line); else console.log(line);
  write(`bridge-${day()}.log`, line);
}

/** Bytes from / to an analyzer, control characters shown as <ENQ>, <STX>… (for checking codes and protocol). */
const NAMES = { 0x02: "<STX>", 0x03: "<ETX>", 0x04: "<EOT>", 0x05: "<ENQ>", 0x06: "<ACK>", 0x0b: "<VT>", 0x0d: "<CR>\n", 0x0a: "<LF>", 0x15: "<NAK>", 0x17: "<ETB>", 0x1c: "<FS>" };
export function rawLog(machine, dirArrow, buf) {
  let s = "";
  for (const b of buf) s += NAMES[b] ?? (b < 0x20 || b > 0x7e ? `<${b.toString(16).padStart(2, "0")}>` : String.fromCharCode(b));
  write(`raw-${String(machine).replace(/[^\w-]+/g, "_")}-${day()}.log`, `${new Date().toISOString()} ${dirArrow} ${s}`);
}

/**
 * This machine's raw log for LabXpro to check its codes (sent only when the lab owner asks, Bridge 1.2): today's file,
 * else yesterday's; the newest part when it is long. "" when there is none yet.
 */
export function readRawLog(machine, maxChars = 190_000, now = new Date()) {
  const safe = String(machine).replace(/[^\w-]+/g, "_");
  for (const back of [0, 1]) {
    const d = new Date(now.getTime() - back * 86_400_000).toISOString().slice(0, 10);
    try {
      const text = fs.readFileSync(path.join(dir, `raw-${safe}-${d}.log`), "utf8");
      if (text.trim()) return text.length > maxChars ? text.slice(text.length - maxChars).replace(/^[^\n]*\n/, "") : text;
    } catch { /* no file that day */ }
  }
  return "";
}
