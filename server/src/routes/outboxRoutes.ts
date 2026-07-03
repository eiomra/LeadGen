import { Router } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../http/errors.js";
import { getCampaignStep } from "../repositories/campaignsRepository.js";
import { getMailQueue } from "../queues/queues.js";
import { getOutboxItem, getOutboxProgress, getQueuedOutboxItems, listOutbox, markOutboxFailed, markOutboxSent, queueCampaignForVerifiedLeads, queueEmail } from "../repositories/outboxRepository.js";
import { sendMail } from "../services/mailService.js";

export const outboxRoutes = Router();

const QueueSchema = z.object({
  lead_id: z.string().optional(),
  campaign_id: z.string().optional(),
  to: z.string().email(),
  subject: z.string(),
  body: z.string().optional(),
  html: z.string().optional(),
  scheduled_at: z.string().optional(),
});

outboxRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ outbox: await listOutbox() });
  })
);

outboxRoutes.post(
  "/queue",
  asyncHandler(async (req, res) => {
    const input = QueueSchema.parse(req.body);
    const item = await queueEmail({ ...input, body: input.body || input.html || "" });
    res.status(201).json({ outbox_id: item.id, status: "queued" });
  })
);

outboxRoutes.get(
  "/progress",
  asyncHandler(async (req, res) => {
    res.json({
      progress: await getOutboxProgress({
        campaign_id: String(req.query.campaign_id || ""),
        workspace: String(req.query.workspace || ""),
      }),
    });
  })
);

outboxRoutes.post(
  "/queue-campaign",
  asyncHandler(async (req, res) => {
    const input = z.object({ campaign_id: z.string(), step_order: z.number().optional(), workspace: z.string().optional() }).parse(req.body);
    const campaign = await getCampaignStep(input.campaign_id, input.step_order ?? 1);
    if (!campaign) throw new HttpError(404, "Campaign or campaign email step not found.");
    const inserted = await queueCampaignForVerifiedLeads({
      campaign_id: input.campaign_id,
      workspace: input.workspace || campaign.segment || "",
      subject: campaign.subject,
      body: campaign.body,
    });
    res.status(201).json({
      queued: inserted,
      progress: await getOutboxProgress({ campaign_id: input.campaign_id, workspace: input.workspace || campaign.segment || "" }),
    });
  })
);

outboxRoutes.post(
  "/send-batch",
  asyncHandler(async (req, res) => {
    const input = z.object({ campaign_id: z.string().optional(), workspace: z.string().optional(), limit: z.number().optional() }).parse(req.body);
    const items = await getQueuedOutboxItems({
      campaign_id: input.campaign_id,
      workspace: input.workspace || "",
      limit: Math.min(Math.max(input.limit ?? 10, 1), 100),
    });

    const sent = [];
    const failed = [];
    for (const item of items) {
      try {
        const result = await sendMail({ to: item.recipient_email, subject: item.subject, html: item.body });
        await markOutboxSent(String(item.id), result.message_id);
        sent.push(item.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Email sending failed.";
        await markOutboxFailed(String(item.id), message);
        failed.push({ id: item.id, error: message });
      }
    }

    res.json({
      sent,
      failed,
      progress: await getOutboxProgress({ campaign_id: input.campaign_id, workspace: input.workspace || "" }),
    });
  })
);

outboxRoutes.post(
  "/send",
  asyncHandler(async (req, res) => {
    const input = z.object({ outbox_id: z.string(), async: z.boolean().optional() }).parse(req.body);
    if (input.async) {
      if (process.env.START_WORKERS !== "true") {
        res.status(400).json({ error: "Async email sending requires Redis. Set START_WORKERS=true after Redis is running, or use async:false." });
        return;
      }
      const mailQueue = getMailQueue();
      await mailQueue.add("send-email", { outboxId: input.outbox_id });
      res.json({ queued: true });
      return;
    }
    const item = await getOutboxItem(input.outbox_id);
    if (!item) throw new HttpError(404, "Outbox item not found.");
    try {
      const result = await sendMail({ to: item.recipient_email, subject: item.subject, html: item.body });
      await markOutboxSent(input.outbox_id, result.message_id);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Email sending failed.";
      await markOutboxFailed(input.outbox_id, message);
      throw error;
    }
  })
);
