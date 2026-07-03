import { Worker } from "bullmq";
import { createLead } from "../repositories/leadsRepository.js";
import { getOutboxItem, markOutboxFailed, markOutboxSent } from "../repositories/outboxRepository.js";
import { saveScrapeResults, setScrapeJobStatus } from "../repositories/scrapeRepository.js";
import { saveVerification } from "../repositories/verificationRepository.js";
import { sendMail } from "../services/mailService.js";
import { scrapeSites } from "../services/scraperService.js";
import { verifyEmail } from "../services/verificationService.js";
import { redisConnection } from "./connection.js";

export function startWorkers() {
  new Worker(
    "scrape",
    async (job) => {
      const { jobId, urls, maxPages } = job.data as { jobId: string; urls: string[]; maxPages: number };
      await setScrapeJobStatus(jobId, "running");
      const results = await scrapeSites(urls, maxPages);
      await saveScrapeResults(jobId, results);
      for (const result of results) {
        if (result.email) {
          await createLead({
            email: result.email,
            company: result.website,
            website: result.website,
            phone: result.phone,
            source: "Scraper",
            status: "New",
            score: result.confidence,
            raw: result,
          });
        }
      }
      await setScrapeJobStatus(jobId, "completed");
      return results;
    },
    { connection: redisConnection }
  );

  new Worker(
    "verify",
    async (job) => {
      const { leadId, email } = job.data as { leadId?: string; email: string };
      const result = await verifyEmail(email);
      await saveVerification({ lead_id: leadId, ...result });
      return result;
    },
    { connection: redisConnection }
  );

  new Worker(
    "mail",
    async (job) => {
      const { outboxId } = job.data as { outboxId: string };
      const item = await getOutboxItem(outboxId);
      if (!item) throw new Error("Outbox item not found.");
      try {
        const result = await sendMail({ to: item.recipient_email, subject: item.subject, html: item.body });
        await markOutboxSent(outboxId, result.message_id);
        return result;
      } catch (error) {
        await markOutboxFailed(outboxId, error instanceof Error ? error.message : String(error));
        throw error;
      }
    },
    { connection: redisConnection }
  );
}
