import { Router } from "express";

export const healthRoutes = Router();

healthRoutes.get("/", (_req, res) => {
  res.json({ ok: true, service: "leadgen-api", time: new Date().toISOString() });
});
