import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../http/errors.js";
import { createScrapeJob, listScrapeJobs, saveScrapeResults, setScrapeJobStatus } from "../repositories/scrapeRepository.js";
import { createLead, findLeadByEmail } from "../repositories/leadsRepository.js";
import { getScrapeQueue } from "../queues/queues.js";
import { scrapeSites } from "../services/scraperService.js";

export const scrapeRoutes = Router();

const ScrapeSchema = z.object({
  urls: z.union([z.string(), z.array(z.string())]),
  max_pages: z.number().optional(),
  delay_seconds: z.number().optional(),
  workspace: z.string().optional(),
  async: z.boolean().optional(),
});

scrapeRoutes.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = ScrapeSchema.parse(req.body);
    const urls = Array.isArray(input.urls) ? input.urls : input.urls.split(/\s+/).filter(Boolean);
    const maxPages = input.max_pages ?? 4;
    const jobId = await createScrapeJob({ urls, maxPages });

    if (input.async) {
      if (process.env.START_WORKERS !== "true") {
        res.status(400).json({ error: "Async scraping requires Redis. Set START_WORKERS=true after Redis is running, or use async:false." });
        return;
      }
      const scrapeQueue = getScrapeQueue();
      await scrapeQueue.add("scrape-sites", { jobId, urls, maxPages });
      res.json({ job_id: jobId, queued: true, results: [] });
      return;
    }

    await setScrapeJobStatus(jobId, "running");
    const results = await scrapeSites(urls, maxPages, input.delay_seconds ?? 0);
    await saveScrapeResults(jobId, results);
    for (const result of results) {
      if (result.email && !(await findLeadByEmail(result.email, input.workspace))) {
        await createLead({
          email: result.email,
          company: result.website,
          website: result.website,
          phone: result.phone,
          source: "Scraper",
          status: "New",
          segment: input.workspace,
          score: result.confidence,
          raw: result,
        });
      }
    }
    await setScrapeJobStatus(jobId, "completed");
    res.json({ job_id: jobId, results });
  })
);

scrapeRoutes.get(
  "/jobs",
  asyncHandler(async (_req, res) => {
    res.json({ jobs: await listScrapeJobs() });
  })
);
