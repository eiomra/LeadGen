import { Router } from "express";
import { asyncHandler } from "../http/errors.js";
import { getReportMetrics } from "../repositories/reportsRepository.js";

export const reportRoutes = Router();

reportRoutes.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json({ metrics: await getReportMetrics(String(req.query.workspace || "")) });
  })
);

reportRoutes.get(
  "/export",
  asyncHandler(async (req, res) => {
    const metrics = await getReportMetrics(String(req.query.workspace || ""));
    const rows = Object.entries(metrics).map(([key, value]) => `${key},${value}`);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="reports-export.csv"`);
    res.send(["metric,value", ...rows].join("\n"));
  })
);
