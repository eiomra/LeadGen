import { query } from "../db/pool.js";

export async function getSettings(includeSecrets = false) {
  const result = await query<{ key: string; value: string }>("SELECT key, value FROM settings");
  const settings = Object.fromEntries(result.rows.map((row) => [row.key, row.value]));
  if (!includeSecrets) delete settings.smtp_pass;
  return settings;
}

export async function updateSettings(input: Record<string, string>) {
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    await query("INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [
      key,
      String(value),
    ]);
  }
  return getSettings(false);
}
