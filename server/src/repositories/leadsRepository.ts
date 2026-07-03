import { query } from "../db/pool.js";
import type { Lead } from "../types.js";

export async function listLeads(search = "", workspace = "") {
  const hasSearch = search.trim();
  const hasWorkspace = workspace.trim();
  if (hasSearch || hasWorkspace) {
    const needle = `%${search.trim()}%`;
    const workspaceName = workspace.trim();
    const result = await query<Lead>(
      `
      SELECT * FROM leads
      WHERE
        ($2 = '' OR segment = $2)
        AND (
          $1 = '%%'
          OR first_name ILIKE $1
          OR last_name ILIKE $1
          OR email ILIKE $1
          OR company ILIKE $1
          OR segment ILIKE $1
        )
      ORDER BY created_at DESC, id DESC
      `,
      [needle, workspaceName]
    );
    return result.rows;
  }

  const result = await query<Lead>("SELECT * FROM leads ORDER BY created_at DESC, id DESC");
  return result.rows;
}

export async function exportLeadsCsv(search = "", workspace = "") {
  const leads = await listLeads(search, workspace);
  const headers = ["id", "first_name", "last_name", "email", "company", "website", "phone", "source", "status", "segment", "score", "created_at"];
  const rows = leads.map((lead) => headers.map((header) => csvCell((lead as Record<string, unknown>)[header])).join(","));
  return [headers.join(","), ...rows].join("\n");
}

export async function createLead(input: Partial<Lead>) {
  const result = await query<Lead>(
    `
    INSERT INTO leads
    (first_name, last_name, email, company, website, phone, source, status, segment, score, raw)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    RETURNING *
    `,
    [
      clean(input.first_name),
      clean(input.last_name),
      clean(input.email),
      clean(input.company),
      clean(input.website),
      clean(input.phone),
      input.source ?? "Manual",
      input.status ?? "New",
      input.segment ?? null,
      input.score ?? 70,
      input.raw ?? {},
    ]
  );
  return result.rows[0];
}

export async function updateLead(id: string, input: Partial<Lead>) {
  const allowed = ["first_name", "last_name", "email", "company", "website", "phone", "source", "status", "segment", "score"] as const;
  const fields = allowed.filter((field) => input[field] !== undefined);
  if (fields.length === 0) return null;
  const assignments = fields.map((field, index) => `${field} = $${index + 1}`).join(", ");
  const values = fields.map((field) => (typeof input[field] === "string" ? clean(input[field]) : input[field]));
  const result = await query<Lead>(`UPDATE leads SET ${assignments} WHERE id = $${fields.length + 1} RETURNING *`, [...values, id]);
  return result.rows[0] ?? null;
}

function clean(value: unknown) {
  if (typeof value !== "string") return value ?? null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function csvCell(value: unknown) {
  const text = value === undefined || value === null ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function deleteLead(id: string) {
  await query("DELETE FROM leads WHERE id = $1", [id]);
}

export async function findLeadByEmail(email: string, workspace = "") {
  const result = await query<Lead>(
    "SELECT * FROM leads WHERE email = $1 AND ($2 = '' OR segment = $2) LIMIT 1",
    [email, workspace]
  );
  return result.rows[0] ?? null;
}

export async function setLeadVerified(id: string) {
  await query("UPDATE leads SET status = 'Verified' WHERE id = $1", [id]);
}
