import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export function getScrapeQueue() {
  return new Queue("scrape", { connection: redisConnection });
}

export function getVerifyQueue() {
  return new Queue("verify", { connection: redisConnection });
}

export function getMailQueue() {
  return new Queue("mail", { connection: redisConnection });
}
