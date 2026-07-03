import cors from "cors";
import express from "express";
import { authRoutes } from "./routes/authRoutes.js";
import { campaignRoutes } from "./routes/campaignRoutes.js";
import { emailRoutes } from "./routes/emailRoutes.js";
import { errorHandler } from "./http/errors.js";
import { healthRoutes } from "./routes/healthRoutes.js";
import { importRoutes } from "./routes/importRoutes.js";
import { inboxRoutes } from "./routes/inboxRoutes.js";
import { leadRoutes } from "./routes/leadRoutes.js";
import { outboxRoutes } from "./routes/outboxRoutes.js";
import { reportRoutes } from "./routes/reportRoutes.js";
import { scrapeRoutes } from "./routes/scrapeRoutes.js";
import { settingsRoutes } from "./routes/settingsRoutes.js";
import { verifyRoutes } from "./routes/verifyRoutes.js";
import { workspaceRoutes } from "./routes/workspaceRoutes.js";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  app.use("/api/health", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/leads", leadRoutes);
  app.use("/api/import", importRoutes);
  app.use("/api/inbox", inboxRoutes);
  app.use("/api/scrape", scrapeRoutes);
  app.use("/api/verify", verifyRoutes);
  app.use("/api/campaigns", campaignRoutes);
  app.use("/api/outbox", outboxRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/settings", settingsRoutes);
  app.use("/api/email", emailRoutes);
  app.use("/api/workspaces", workspaceRoutes);

  app.use(errorHandler);
  return app;
}
