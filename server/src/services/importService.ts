import { parse } from "node:path";
import { createLead, findLeadByEmail } from "../repositories/leadsRepository.js";
import { createImportRecord } from "../repositories/importsRepository.js";

const FIELD_ALIASES: Record<string, string[]> = {
  first_name: ["first_name", "firstname", "first", "first name"],
  last_name: ["last_name", "lastname", "last", "last name"],
  email: ["email", "email_address", "email address", "mail"],
  company: ["company", "business", "business_name", "organization"],
  website: ["website", "domain", "site", "url", "website_url"],
  phone: ["phone", "telephone", "mobile"],
  segment: ["segment", "industry", "category", "niche"],
};

export async function importLeads(fileName: string, content: string, workspace?: string) {
  const rows = parseLeadFile(fileName, content);
  let rowsImported = 0;
  let duplicates = 0;
  let missingEmail = 0;
  const preview = [];

  for (const row of rows) {
    if (!row.email) {
      missingEmail++;
      preview.push({ ...row, import_status: "missing_email" });
      continue;
    }

    const existing = await findLeadByEmail(row.email, workspace || row.segment);
    if (existing) {
      duplicates++;
      preview.push({ ...row, import_status: "duplicate" });
      continue;
    }

    await createLead({
      ...row,
      segment: workspace || row.segment,
      source: fileName.toLowerCase().endsWith(".json") ? "JSON" : "CSV",
      status: "New",
      score: 72,
      raw: row.raw,
    });
    rowsImported++;
    preview.push({ ...row, import_status: "imported" });
  }

  const fileType = parse(fileName).ext.replace(".", "") || "csv";
  await createImportRecord({
    fileName,
    fileType,
    rowsDetected: rows.length,
    rowsImported,
    duplicates,
    missingEmail,
  });

  return {
    summary: {
      file_name: fileName,
      rows_detected: rows.length,
      rows_imported: rowsImported,
      duplicates,
      missing_email: missingEmail,
    },
    preview: preview.slice(0, 50),
  };
}

function parseLeadFile(fileName: string, content: string) {
  if (fileName.toLowerCase().endsWith(".json")) return parseJson(content);
  return parseCsv(content);
}

function parseJson(content: string) {
  const parsed = JSON.parse(content || "[]");
  const rows = Array.isArray(parsed) ? parsed : parsed.leads || parsed.contacts || [parsed];
  return rows.map(normalizeRow);
}

function parseCsv(content: string) {
  const lines = content.split(/\r?\n/).filter(Boolean);
  const headers = (lines.shift() || "").split(",").map((header) => header.trim());
  return lines.map((line) => {
    const values = splitCsvLine(line);
    return normalizeRow(Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  });
}

function splitCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (const char of line) {
    if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      values.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current.trim());
  return values;
}

function normalizeRow(row: Record<string, unknown>) {
  const lowered = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase(), String(value ?? "").trim()]));
  const normalized: Record<string, string | Record<string, unknown>> = {};
  for (const [target, aliases] of Object.entries(FIELD_ALIASES)) {
    normalized[target] = aliases.map((alias) => lowered[alias]).find(Boolean) ?? "";
  }
  normalized.raw = row;
  return normalized as {
    first_name: string;
    last_name: string;
    email: string;
    company: string;
    website: string;
    phone: string;
    segment: string;
    raw: Record<string, unknown>;
  };
}
