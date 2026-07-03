import { Router } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../http/errors.js";
import { createLead, deleteLead, exportLeadsCsv, listLeads, updateLead } from "../repositories/leadsRepository.js";

export const leadRoutes = Router();

const LeadSchema = z.object({
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  email: z.string().optional(),
  company: z.string().optional(),
  website: z.string().optional(),
  phone: z.string().optional(),
  source: z.string().optional(),
  status: z.string().optional(),
  segment: z.string().optional(),
  score: z.number().optional(),
});

leadRoutes.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ leads: await listLeads(String(req.query.search || ""), String(req.query.workspace || "")) });
  })
);

leadRoutes.get(
  "/export",
  asyncHandler(async (req, res) => {
    const csv = await exportLeadsCsv(String(req.query.search || ""), String(req.query.workspace || ""));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="leads-export.csv"`);
    res.send(csv);
  })
);

leadRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    res.status(201).json({ lead: await createLead(LeadSchema.parse(req.body)) });
  })
);

leadRoutes.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const lead = await updateLead(String(req.params.id), LeadSchema.partial().parse(req.body));
    if (!lead) throw new HttpError(404, "Lead not found.");
    res.json({ lead });
  })
);

leadRoutes.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await deleteLead(String(req.params.id));
    res.json({ deleted: true });
  })
);
