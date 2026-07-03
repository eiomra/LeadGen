import { query } from "../db/pool.js";
import { HttpError } from "../http/errors.js";

export async function listWorkspaces() {
  const result = await query(
    `
    SELECT
      workspaces.*,
      COALESCE(COUNT(leads.id), 0)::int AS lead_count
    FROM workspaces
    LEFT JOIN leads ON leads.segment = workspaces.name
    GROUP BY workspaces.id
    ORDER BY workspaces.created_at DESC, workspaces.id DESC
    `
  );
  return result.rows;
}

export async function createWorkspace(input: { name: string; description?: string }) {
  const name = input.name.trim();
  const result = await query(
    `
    INSERT INTO workspaces (name, description)
    VALUES ($1, $2)
    ON CONFLICT (name) DO UPDATE SET description = COALESCE(EXCLUDED.description, workspaces.description)
    RETURNING *
    `,
    [name, input.description?.trim() || null]
  );
  return result.rows[0];
}

export async function updateWorkspace(id: string, input: { name: string; description?: string }) {
  const name = input.name.trim();
  if (!name) throw new HttpError(400, "Workspace name is required.");

  const current = await query("SELECT * FROM workspaces WHERE id = $1", [id]);
  if (!current.rows[0]) return null;

  const existing = await query("SELECT id FROM workspaces WHERE lower(name) = lower($1) AND id <> $2", [name, id]);
  if (existing.rows[0]) throw new HttpError(409, "A workspace with that name already exists.");

  const oldName = current.rows[0].name;
  const result = await query(
    `
    UPDATE workspaces
    SET name = $2, description = $3
    WHERE id = $1
    RETURNING *
    `,
    [id, name, input.description?.trim() || null]
  );

  if (oldName !== name) {
    await query("UPDATE leads SET segment = $1 WHERE segment = $2", [name, oldName]);
    await query("UPDATE campaigns SET segment = $1 WHERE segment = $2", [name, oldName]);
  }

  return result.rows[0];
}

export async function deleteWorkspace(id: string) {
  const count = await query<{ count: string }>("SELECT COUNT(*)::text AS count FROM workspaces");
  if (Number(count.rows[0]?.count ?? 0) <= 1) {
    throw new HttpError(400, "At least one workspace is required.");
  }

  const current = await query("SELECT * FROM workspaces WHERE id = $1", [id]);
  if (!current.rows[0]) return null;

  const name = current.rows[0].name;
  await query("UPDATE leads SET segment = NULL WHERE segment = $1", [name]);
  await query("UPDATE campaigns SET segment = NULL WHERE segment = $1", [name]);
  await query("DELETE FROM workspaces WHERE id = $1", [id]);

  return current.rows[0];
}
