import { Router } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../http/errors.js";
import { createCampaign, listCampaigns, updateCampaign } from "../repositories/campaignsRepository.js";

export const campaignRoutes = Router();

const CampaignSchema = z.object({
  name: z.string().min(1),
  segment: z.string().optional(),
  status: z.string().optional(),
  steps: z.array(z.object({ delay_days: z.number().optional(), subject: z.string(), body: z.string() })).optional(),
});

campaignRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ campaigns: await listCampaigns() });
  })
);

campaignRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    res.status(201).json({ campaign: await createCampaign(CampaignSchema.parse(req.body)) });
  })
);

campaignRoutes.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const campaign = await updateCampaign(String(req.params.id), CampaignSchema.parse(req.body));
    if (!campaign) throw new HttpError(404, "Campaign not found.");
    res.json({ campaign });
  })
);
