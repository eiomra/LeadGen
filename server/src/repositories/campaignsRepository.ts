import { query } from "../db/pool.js";

export async function listCampaigns() {
  const campaigns = await query("SELECT * FROM campaigns ORDER BY id DESC");
  const steps = await query("SELECT * FROM campaign_steps ORDER BY campaign_id, step_order");
  return campaigns.rows.map((campaign: any) => ({
    ...campaign,
    steps: steps.rows.filter((step: any) => step.campaign_id === campaign.id),
  }));
}

export async function createCampaign(input: {
  name: string;
  segment?: string;
  status?: string;
  steps?: Array<{ delay_days?: number; subject: string; body: string }>;
}) {
  const result = await query<{ id: string }>(
    "INSERT INTO campaigns (name, segment, status) VALUES ($1,$2,$3) RETURNING id",
    [input.name, input.segment ?? null, input.status ?? "draft"]
  );
  const campaignId = result.rows[0].id;
  for (const [index, step] of (input.steps ?? []).entries()) {
    await query(
      `
      INSERT INTO campaign_steps (campaign_id, step_order, delay_days, subject, body)
      VALUES ($1,$2,$3,$4,$5)
      `,
      [campaignId, index + 1, step.delay_days ?? 0, step.subject, step.body]
    );
  }
  return { id: campaignId };
}

export async function updateCampaign(
  id: string,
  input: {
    name: string;
    segment?: string;
    status?: string;
    steps?: Array<{ delay_days?: number; subject: string; body: string }>;
  }
) {
  const result = await query<{ id: string }>(
    "UPDATE campaigns SET name = $1, segment = $2, status = $3 WHERE id = $4 RETURNING id",
    [input.name, input.segment ?? null, input.status ?? "draft", id]
  );
  const campaignId = result.rows[0]?.id;
  if (!campaignId) return null;

  await query("DELETE FROM campaign_steps WHERE campaign_id = $1", [campaignId]);
  for (const [index, step] of (input.steps ?? []).entries()) {
    await query(
      `
      INSERT INTO campaign_steps (campaign_id, step_order, delay_days, subject, body)
      VALUES ($1,$2,$3,$4,$5)
      `,
      [campaignId, index + 1, step.delay_days ?? 0, step.subject, step.body]
    );
  }
  return { id: campaignId };
}

export async function getCampaignStep(id: string, stepOrder = 1) {
  const campaign = await query<{ id: string; name: string; segment: string | null }>(
    "SELECT id, name, segment FROM campaigns WHERE id = $1",
    [id]
  );
  if (!campaign.rows[0]) return null;
  const step = await query<{ subject: string; body: string }>(
    "SELECT subject, body FROM campaign_steps WHERE campaign_id = $1 AND step_order = $2 ORDER BY step_order ASC LIMIT 1",
    [id, stepOrder]
  );
  if (!step.rows[0]) return null;
  return {
    ...campaign.rows[0],
    subject: step.rows[0].subject,
    body: step.rows[0].body,
  };
}
