import { query } from "../db/pool.js";
import type { ScrapeResult } from "../types.js";

export async function createScrapeJob(settings: unknown) {
  const result = await query<{ id: string }>("INSERT INTO scrape_jobs (status, settings) VALUES ('queued', $1) RETURNING id", [settings]);
  return result.rows[0].id;
}

export async function setScrapeJobStatus(id: string, status: string) {
  await query("UPDATE scrape_jobs SET status = $2, completed_at = CASE WHEN $2 = 'completed' THEN now() ELSE completed_at END WHERE id = $1", [
    id,
    status,
  ]);
}

export async function saveScrapeResults(jobId: string, results: ScrapeResult[]) {
  for (const result of results) {
    await query(
      `
      INSERT INTO scrape_results (job_id, website, email, phone, contact_page, confidence, status, raw)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      `,
      [
        jobId,
        result.website,
        result.email ?? null,
        result.phone ?? null,
        result.contact_page ?? null,
        result.confidence,
        result.status,
        result.raw ?? {},
      ]
    );
  }
}

export async function listScrapeJobs() {
  const result = await query("SELECT * FROM scrape_jobs ORDER BY id DESC LIMIT 20");
  return result.rows;
}
