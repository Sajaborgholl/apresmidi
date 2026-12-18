// Turns a host's spreadsheet (CSV or Excel) or picked phone contacts into
// guest rows for the import preview. Browser-only helpers; the server checks
// every row again (lib/guestRules.ts) when they're added.

import { toLatinDigits } from "@/lib/guestRules";

// `row`: the row number in the spreadsheet (as Excel shows it), so the
// preview can say "Row 4". `raw`: the number as it was written in the file.
// `shortened`: Excel saved the number in its short form ("9.61707E+10"),
// which has lost digits for good.
export type ImportRow = { name: string; phone: string; seats: string; row?: number; raw?: string; shortened?: boolean };

// "9.61707E+10": how Excel shows a long number it treats as a number, and
// how it writes it into a .csv — the real digits are gone.
export function isShortenedNumber(raw: string): boolean {
  return /^\s*\d+(?:[.,]\d+)?e\+?\d+\s*$/i.test(raw);
}

// Numbers typed without a country code get the host's chosen one. Kept as
// they are: "+961…", "00961…", and numbers that already start with the
// chosen code. A leading 0 (local format) is replaced by the code, and other
// numbers of up to 10 digits get it in front (a UAE "50 123 4567" with the
// UAE chosen is +971 50 123 4567). Longer ones are taken to start with
// their own country code already. Arabic and Persian digits count too.
export function withCountryCode(raw: string, dial: string): string {
  const text = toLatinDigits(String(raw ?? "")).trim();
  if (!text) return "";
  if (text.startsWith("+") || text.startsWith("00")) return text;
  const digits = text.replace(/\D/g, "");
  const code = dial.replace(/\D/g, "");
  if (!code) return digits;
  if (digits.startsWith("0")) return code + digits.replace(/^0+/, "");
  if (digits.startsWith(code) && digits.length >= code.length + 7) return digits;
  if (digits.length <= 10) return code + digits;
  return digits;
}

// Splits CSV text into rows (quotes, doubled quotes and newlines inside
// quotes handled). Uses ; when the first line has more ; than , (Excel in
// many locales saves CSV that way).
export function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// Reads the guest columns from a sheet's rows. With a header row, columns are
// found by name; without one, they're taken as name, number, seats in that
// order. Works with our Excel template, hand-made sheets, and contacts
// exported from Google Contacts or Outlook (which have dozens of columns:
// "First Name", "Phonetic First Name", "Phone 1 - Value", "Mobile Phone",
// "Account"…), so the wrong column is never taken for the name or number.
export function rowsToGuests(cells: unknown[][], dial: string): ImportRow[] {
  const text = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
  if (cells.length === 0) return [];
  const header = cells[0].map((c) => text(c).toLowerCase().replace(/\s+/g, " "));
  // The first column matching any of the patterns, tried in order, skipping
  // columns that only look like a match.
  const pick = (patterns: RegExp[], skip: RegExp, not: number[] = []) => {
    for (const re of patterns) {
      const i = header.findIndex((h, idx) => !not.includes(idx) && re.test(h) && !skip.test(h));
      if (i !== -1) return i;
    }
    return -1;
  };

  let seatsCol = pick([/\b(seats?|pax|guests|people|nb)\b|number of|how many|^count$/], /name|phone|whats|mobile/);
  let phoneCol = pick(
    [/whats/, /mobile|cell/, /phone.*value/, /phone|tel\b|telephone|number|رقم|هاتف|جوال/],
    /phonetic|label|type|fax|pager|^count$|number of|how many/,
    [seatsCol]
  );
  let nameCol = pick(
    [/^(guest |full |display )?name$/, /guest name|full name|display name|الاسم|اسم/, /name/],
    /phonetic|first|last|middle|given|family|nick|maiden|yomi|suffix|prefix|title|company|organi[sz]ation|file as/
  );
  // No single name column (Outlook, Google): join first and last names.
  const firstCol = nameCol === -1 ? pick([/first name|given name/], /phonetic|yomi/) : -1;
  const lastCol = nameCol === -1 ? pick([/last name|family name|surname/], /phonetic|yomi/) : -1;

  const hasHeader = nameCol !== -1 || firstCol !== -1 || phoneCol !== -1;
  if (!hasHeader) {
    nameCol = 0;
    phoneCol = 1;
    seatsCol = 2;
  }
  const body = hasHeader ? cells.slice(1) : cells;
  const nameOf = (r: unknown[]) =>
    nameCol !== -1 ? text(r[nameCol]) : [firstCol, lastCol].filter((c) => c !== -1).map((c) => text(r[c])).filter(Boolean).join(" ");
  return body
    .map((r, i) => {
      // Google Contacts puts several numbers in one cell: "a ::: b".
      const raw = phoneCol === -1 ? "" : text(r[phoneCol]).split(":::")[0].trim();
      return {
        name: nameOf(r),
        phone: withCountryCode(raw, dial),
        seats: seatsCol === -1 ? "1" : text(r[seatsCol]) || "1",
        row: i + (hasHeader ? 2 : 1),
        raw,
        shortened: isShortenedNumber(raw),
      };
    })
    .filter((r) => r.name || r.phone);
}

// Decodes vCard 2.1 QUOTED-PRINTABLE text ("=D8=B3=D8=A7…") as UTF-8, so
// names exported from Android in Arabic (or any script) come through intact.
function decodeQuotedPrintable(text: string): string {
  const encoder = new TextEncoder();
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const hex = text.slice(i + 1, i + 3);
    if (text[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(parseInt(hex, 16));
      i += 2;
    } else {
      const ch = String.fromCodePoint(text.codePointAt(i) ?? 0);
      bytes.push(...encoder.encode(ch));
      i += ch.length - 1;
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

// A vCard value's parts ("Haddad;Rami;;;"), split on the semicolons that
// aren't escaped ("\\;" is a semicolon inside a part). Written out rather
// than as a regex lookbehind, which Safari before 16.4 can't even read: the
// whole guest-import code would fail to load there.
function splitVcfParts(value: string): string[] {
  const parts: string[] = [];
  let part = "";
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "\\" && i + 1 < value.length) {
      part += c + value[i + 1];
      i++;
    } else if (c === ";") {
      parts.push(part);
      part = "";
    } else {
      part += c;
    }
  }
  parts.push(part);
  return parts;
}

function unescapeVcf(value: string): string {
  return value.replace(/\\([nN,;:\\])/g, (_, c: string) => (c === "n" || c === "N" ? " " : c));
}

// Reads a contacts file (.vcf / vCard 2.1, 3.0 or 4.0) as exported from an
// iPhone's or Android phone's Contacts app, or from Google Contacts. Each
// contact becomes one guest; when a contact has several numbers the mobile
// one is used, then the preferred one, then the first.
export function parseVcf(text: string, dial: string): ImportRow[] {
  // A line starting with a space or tab continues the one before it. vCard
  // 2.1 quoted-printable values instead end a line with "=" to continue.
  const raw = text.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const lines: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    let line = raw[i];
    const head = line.slice(0, Math.max(0, line.indexOf(":")));
    if (/QUOTED-PRINTABLE/i.test(head)) {
      while (line.endsWith("=") && i + 1 < raw.length) line = line.slice(0, -1) + raw[++i];
    }
    lines.push(line);
  }

  const rows: ImportRow[] = [];
  let card: { fn: string; n: string; tels: { value: string; types: string }[] } | null = null;

  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const [rawName, ...params] = line.slice(0, colon).split(";");
    const prop = rawName.replace(/^[^.]*\./, "").toUpperCase();
    const paramText = params.join(";").toUpperCase();
    let value = line.slice(colon + 1);
    if (params.some((p) => /^(ENCODING=)?QUOTED-PRINTABLE$/i.test(p.trim()))) value = decodeQuotedPrintable(value);

    if (prop === "BEGIN" && value.trim().toUpperCase() === "VCARD") {
      card = { fn: "", n: "", tels: [] };
    } else if (!card) {
      continue;
    } else if (prop === "FN") {
      card.fn = unescapeVcf(value).trim();
    } else if (prop === "N") {
      const [family = "", given = ""] = splitVcfParts(value).map((p) => unescapeVcf(p).trim());
      card.n = [given, family].filter(Boolean).join(" ");
    } else if (prop === "TEL") {
      const number = value.trim().replace(/^tel:/i, "");
      if (number) card.tels.push({ value: number, types: paramText });
    } else if (prop === "END" && value.trim().toUpperCase() === "VCARD") {
      const tel =
        card.tels.find((t) => /CELL|MOBILE|IPHONE/.test(t.types)) ??
        card.tels.find((t) => /PREF/.test(t.types)) ??
        card.tels[0];
      const name = (card.fn || card.n).replace(/\s+/g, " ").trim();
      const phone = withCountryCode(tel?.value ?? "", dial);
      if (name || phone) rows.push({ name, phone, seats: "1", raw: tel?.value ?? "" });
      card = null;
    }
  }
  return rows;
}

export async function readGuestFile(file: File, dial: string): Promise<ImportRow[]> {
  if (/\.vcf$/i.test(file.name) || /vcard|directory/i.test(file.type)) {
    return parseVcf(await file.text(), dial);
  }
  if (/\.(xlsx)$/i.test(file.name)) {
    // Loaded only when a spreadsheet is picked; reads the first sheet.
    const { readSheet } = await import("read-excel-file/browser");
    const sheet = await readSheet(file);
    return rowsToGuests(sheet as unknown[][], dial);
  }
  return rowsToGuests(parseCsv(await csvFileText(file)), dial);
}

// A CSV's text. Excel on Windows set to Arabic saves CSV in its old Arabic
// codepage (Windows-1256), not UTF-8: read as UTF-8, its names would come
// out as "���". So UTF-8 is tried strictly first, and Windows-1256 after.
async function csvFileText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1256").decode(bytes);
  }
}

// The browser's contact picker (Android Chrome); absent elsewhere.
type ContactsManager = {
  select: (props: string[], opts: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]>;
};

export function contactPicker(): ContactsManager | null {
  if (typeof navigator === "undefined") return null;
  const c = (navigator as unknown as { contacts?: ContactsManager }).contacts;
  return c && typeof c.select === "function" ? c : null;
}

export async function pickContacts(dial: string): Promise<ImportRow[]> {
  const picker = contactPicker();
  if (!picker) return [];
  const picked = await picker.select(["name", "tel"], { multiple: true });
  return picked
    .map((p) => ({
      name: (p.name?.[0] ?? "").trim(),
      phone: withCountryCode(p.tel?.[0] ?? "", dial),
      seats: "1",
      raw: p.tel?.[0] ?? "",
    }))
    .filter((r) => r.name || r.phone);
}
