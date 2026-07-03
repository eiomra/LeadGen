import { query } from "../db/pool.js";

export async function listOutbox() {
  const result = await query(`
    SELECT
      outbox.*,
      leads.segment,
      leads.company,
      leads.first_name,
      leads.last_name
    FROM outbox
    LEFT JOIN leads ON leads.id = outbox.lead_id
    ORDER BY outbox.id DESC
    LIMIT 100
  `);
  return result.rows;
}

export async function getOutboxProgress(input: { campaign_id?: string; workspace?: string }) {
  const result = await query(
    `
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE outbox.status = 'queued')::int AS queued,
      COUNT(*) FILTER (WHERE outbox.status = 'sent')::int AS sent,
      COUNT(*) FILTER (WHERE outbox.status = 'failed')::int AS failed
    FROM outbox
    LEFT JOIN leads ON leads.id = outbox.lead_id
    WHERE ($1 = '' OR outbox.campaign_id = NULLIF($1, '')::bigint)
      AND ($2 = '' OR leads.segment = $2)
    `,
    [input.campaign_id ?? "", input.workspace ?? ""]
  );
  return result.rows[0];
}

export async function getQueuedOutboxItems(input: { campaign_id?: string; workspace?: string; limit: number }) {
  const result = await query(
    `
    SELECT outbox.*
    FROM outbox
    LEFT JOIN leads ON leads.id = outbox.lead_id
    WHERE outbox.status = 'queued'
      AND ($1 = '' OR outbox.campaign_id = NULLIF($1, '')::bigint)
      AND ($1 = '' OR leads.status = 'Verified')
      AND ($2 = '' OR leads.segment = $2)
    ORDER BY outbox.id ASC
    LIMIT $3
    `,
    [input.campaign_id ?? "", input.workspace ?? "", input.limit]
  );
  return result.rows;
}

export async function queueCampaignForVerifiedLeads(input: {
  campaign_id: string;
  workspace?: string;
  subject: string;
  body: string;
}) {
  const leads = await query<{
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string;
    company: string | null;
    website: string | null;
    phone: string | null;
    segment: string | null;
  }>(
    `
    SELECT id, first_name, last_name, email, company, website, phone, segment
    FROM leads
    WHERE email IS NOT NULL
      AND status = 'Verified'
      AND ($1 = '' OR segment = $1)
      AND NOT EXISTS (
        SELECT 1
        FROM outbox existing
        WHERE existing.lead_id = leads.id
          AND existing.campaign_id = $2::bigint
          AND existing.status IN ('queued', 'sent')
      )
    `,
    [input.workspace ?? "", input.campaign_id]
  );
  for (const lead of leads.rows) {
    await queueEmail({
      lead_id: lead.id,
      campaign_id: input.campaign_id,
      to: lead.email,
      subject: renderTemplate(input.subject, lead),
      body: renderTemplate(input.body, lead),
    });
  }
  return leads.rows.length;
}

function renderTemplate(template: string, lead: Record<string, unknown>) {
  return template.replace(/\{\{\s*(first_name|last_name|email|company|website|phone|segment)\s*\}\}/gi, (_match, key) =>
    String(lead[String(key).toLowerCase()] ?? "")
  );
}

export async function queueEmail(input: {
  lead_id?: string;
  campaign_id?: string;
  to: string;
  subject: string;
  body: string;
  scheduled_at?: string;
}) {
  const result = await query<{ id: string }>(
    `
    INSERT INTO outbox (lead_id, campaign_id, recipient_email, subject, body, scheduled_at)
    VALUES ($1,$2,$3,$4,$5,$6)
    RETURNING id
    `,
    [input.lead_id ?? null, input.campaign_id ?? null, input.to, input.subject, input.body, input.scheduled_at ?? null]
  );
  return { id: result.rows[0].id };
}

export async function getOutboxItem(id: string) {
  const result = await query<any>("SELECT * FROM outbox WHERE id = $1", [id]);
  return result.rows[0] ?? null;
}

export async function markOutboxSent(id: string, messageId?: string) {
  await query("UPDATE outbox SET status = 'sent', provider_message_id = $2, sent_at = now() WHERE id = $1", [id, messageId ?? null]);
}

export async function markOutboxFailed(id: string, error: string) {
  await query("UPDATE outbox SET status = 'failed', error = $2 WHERE id = $1", [id, error]);
}
