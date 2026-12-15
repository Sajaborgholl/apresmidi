// CSV export for the dashboard's lists, run in the browser on rows it
// already has.

// Spreadsheet apps run any cell starting with = + - @ (or tab/CR) as a
// formula. Names and messages are typed by guests or hosts, so a "name" like
// =HYPERLINK(...) would otherwise become live on the host's machine. A
// leading apostrophe makes the app treat it as plain text (OWASP's
// recommended fix). Only for typed text: numbers and dates come from the app.
export function sheetText(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function csvCell(value: string | number) {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// A date and time as a host reads it, day first ("15 Dec 2026, 14:05"), in
// their own timezone: never the raw "2026-12-15T12:05:00.000Z".
export function sheetDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// Starts with a byte-order mark: without it, Excel on Windows reads the file
// in the computer's old codepage and Arabic names come out as "Ù…Ø­Ù…Ø¯".
export function csvText(header: string[], rows: (string | number)[][]) {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function downloadCsv(fileName: string, header: string[], rows: (string | number)[][]) {
  const text = csvText(header, rows);
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
