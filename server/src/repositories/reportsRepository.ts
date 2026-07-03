import { query } from "../db/pool.js";

export async function getReportMetrics(workspace = "") {
  const workspaceFilter = workspace.trim();
  const result = await query<{
    total_leads: string;
    verified_leads: string;
    emails_sent: string;
    queued: string;
    replies: string;
  }>(
    `
    SELECT
      (SELECT COUNT(*) FROM leads WHERE ($1 = '' OR segment = $1))::text AS total_leads,
      (SELECT COUNT(*) FROM leads WHERE status = 'Verified' AND ($1 = '' OR segment = $1))::text AS verified_leads,
      (SELECT COUNT(*) FROM outbox LEFT JOIN leads ON leads.id = outbox.lead_id WHERE outbox.status = 'sent' AND ($1 = '' OR leads.segment = $1))::text AS emails_sent,
      (SELECT COUNT(*) FROM outbox LEFT JOIN leads ON leads.id = outbox.lead_id WHERE outbox.status = 'queued' AND ($1 = '' OR leads.segment = $1))::text AS queued,
      (SELECT COUNT(*) FROM inbox_messages LEFT JOIN leads ON leads.id = inbox_messages.lead_id WHERE ($1 = '' OR leads.segment = $1))::text AS replies
  `,
    [workspaceFilter]
  );

  const row = result.rows[0];
  const emailsSent = Number(row.emails_sent);
  const replies = Number(row.replies);
  return {
    total_leads: Number(row.total_leads),
    verified_leads: Number(row.verified_leads),
    emails_sent: emailsSent,
    queued: Number(row.queued),
    open_rate: 0,
    reply_rate: emailsSent > 0 ? Number(((replies / emailsSent) * 100).toFixed(2)) : 0,
    click_rate: 0,
    bounce_rate: 0,
  };
}
