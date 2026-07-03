import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../http/errors.js";
import { createInboxMessage, listInboxMessages } from "../repositories/inboxRepository.js";
import { syncInbox } from "../services/inboxSyncService.js";

export const inboxRoutes = Router();

const InboxMessageSchema = z.object({
  lead_id: z.string().optional(),
  sender_email: z.string().email(),
  subject: z.string().optional(),
  body: z.string().optional(),
  intent: z.string().optional(),
});

inboxRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ messages: await listInboxMessages() });
  })
);

inboxRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = InboxMessageSchema.parse(req.body);
    res.status(201).json({ message: await createInboxMessage(input) });
  })
);

inboxRoutes.post(
  "/sync",
  asyncHandler(async (req, res) => {
    const input = z.object({ limit: z.number().optional() }).parse(req.body || {});
    res.json({ sync: await syncInbox(input.limit ?? 50), messages: await listInboxMessages() });
  })
);
