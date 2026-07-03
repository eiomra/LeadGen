import { Router } from "express";
import { asyncHandler } from "../http/errors.js";
import { getSettings, updateSettings } from "../repositories/settingsRepository.js";

export const settingsRoutes = Router();

settingsRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ settings: await getSettings(false) });
  })
);

settingsRoutes.put(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ settings: await updateSettings(req.body) });
  })
);
