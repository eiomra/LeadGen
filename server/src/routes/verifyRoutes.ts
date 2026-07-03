import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../http/errors.js";
import { listLeads, setLeadVerified } from "../repositories/leadsRepository.js";
import { saveVerification } from "../repositories/verificationRepository.js";
import { getVerifyQueue } from "../queues/queues.js";
import { verifyEmail } from "../services/verificationService.js";

export const verifyRoutes = Router();

const VerifySchema = z.object({
  emails: z.array(z.string()).optional(),
  workspace: z.string().optional(),
  async: z.boolean().optional(),
});

verifyRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = VerifySchema.parse(req.body);
    const leadRows = input.emails
      ? input.emails.map((email) => ({ id: undefined, email }))
      : (await listLeads()).filter((lead) => lead.email && (!input.workspace || lead.segment === input.workspace)).map((lead) => ({ id: lead.id, email: lead.email! }));

    if (input.async) {
      if (process.env.START_WORKERS !== "true") {
        res.status(400).json({ error: "Async verification requires Redis. Set START_WORKERS=true after Redis is running, or use async:false." });
        return;
      }
      const verifyQueue = getVerifyQueue();
      for (const lead of leadRows) await verifyQueue.add("verify-email", { leadId: lead.id, email: lead.email });
      res.json({ queued: leadRows.length, results: [] });
      return;
    }

    const results = [];
    for (const lead of leadRows) {
      const result = await verifyEmail(lead.email);
      await saveVerification({ lead_id: lead.id, ...result });
      if (lead.id && result.risk === "low") await setLeadVerified(lead.id);
      results.push({ lead_id: lead.id, ...result });
    }
    res.json({ results });
  })
);
