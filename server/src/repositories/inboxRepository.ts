import { query } from "../db/pool.js";

export async function listInboxMessages() {
  const result = await query(
    `
    SELECT
      inbox_messages.*,
      leads.first_name,
      leads.last_name,
      leads.company,
      leads.source,
      leads.segment,
      leads.score
    FROM inbox_messages
    LEFT JOIN leads ON leads.id = inbox_messages.lead_id
    ORDER BY inbox_messages.created_at DESC
    LIMIT 100
    `
  );
  return result.rows;
}

export async function createInboxMessage(input: {
  lead_id?: string;
  message_id?: string;
  sender_email: string;
  subject?: string;
  body?: string;
  intent?: string;
}) {
  const result = await query<{ id: string }>(
    `
    INSERT INTO inbox_messages (lead_id, message_id, sender_email, subject, body, intent)
    VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (message_id) WHERE message_id IS NOT NULL DO NOTHING
    RETURNING id
    `,
    [input.lead_id ?? null, input.message_id ?? null, input.sender_email, input.subject ?? null, input.body ?? null, input.intent ?? "open"]
  );
  return result.rows[0] ? { id: result.rows[0].id, imported: true } : { id: null, imported: false };
}

export async function findLeadForReply(senderEmail: string) {
  const result = await query<{ id: string }>(
    `
    SELECT id
    FROM leads
    WHERE email = $1
    ORDER BY created_at DESC, id DESC
    LIMIT 1
    `,
    [senderEmail]
  );
  return result.rows[0] ?? null;
}
