import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../http/errors.js";
import { importLeads } from "../services/importService.js";

export const importRoutes = Router();

const ImportSchema = z.object({
  file_name: z.string().min(1),
  content: z.string(),
  workspace: z.string().optional(),
});

importRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = ImportSchema.parse(req.body);
    res.json(await importLeads(input.file_name, input.content, input.workspace));
  })
);
