export type CsvValue = string | number | boolean | Date | null | undefined;

/**
 * Spreadsheet apps execute cells starting with these characters as formulas,
 * so attendee-written text is prefixed with a quote (OWASP "CSV injection").
 */
const FORMULA_TRIGGERS = /^[=+\-@\t\r]/;

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let text =
    value instanceof Date ? value.toISOString() : typeof value === "boolean" ? (value ? "yes" : "no") : String(value);
  if (typeof value === "string" && FORMULA_TRIGGERS.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** RFC 4180 CSV with CRLF line endings and a UTF-8 BOM so Excel detects the encoding. */
export function toCsv(header: string[], rows: CsvValue[][]): string {
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}
