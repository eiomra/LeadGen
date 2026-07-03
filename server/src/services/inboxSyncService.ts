import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { env } from "../config/env.js";
import { createInboxMessage, findLeadForReply } from "../repositories/inboxRepository.js";
import { getSettings } from "../repositories/settingsRepository.js";

type SyncResult = {
  scanned: number;
  imported: number;
  skipped: number;
};

export async function syncInbox(limit = 50): Promise<SyncResult> {
  const settings = await getSettings(true);
  const host = settings.imap_host || env.IMAP_HOST || settings.smtp_host || env.SMTP_HOST;
  const port = Number(settings.imap_port || env.IMAP_PORT || 993);
  const user = settings.imap_user || env.IMAP_USER || settings.smtp_user || settings.smtp_username || env.SMTP_USER;
  const pass = settings.imap_pass || env.IMAP_PASS || settings.smtp_pass || env.SMTP_PASS;

  if (!host || !user || !pass) throw new Error("IMAP settings are incomplete.");

  const client = new ImapFlow({
    host,
    port,
    secure: port === 993,
    auth: { user, pass },
    logger: false,
  });

  const result: SyncResult = { scanned: 0, imported: 0, skipped: 0 };
  await client.connect();

  const lock = await client.getMailboxLock("INBOX");
  try {
    const status = await client.status("INBOX", { messages: true });
    const messageCount = status.messages || 0;
    if (messageCount === 0) return result;

    const start = Math.max(1, messageCount - limit + 1);
    for await (const message of client.fetch(`${start}:*`, { source: true, envelope: true, internalDate: true })) {
      result.scanned++;
      if (!message.source) {
        result.skipped++;
        continue;
      }

      const parsed = await simpleParser(message.source);
      const sender = parsed.from?.value?.[0]?.address?.toLowerCase();
      if (!sender || sender === user.toLowerCase()) {
        result.skipped++;
        continue;
      }

      const lead = await findLeadForReply(sender);
      if (!lead) {
        result.skipped++;
        continue;
      }

      const created = await createInboxMessage({
        lead_id: lead?.id,
        message_id: parsed.messageId || `imap-${message.uid}`,
        sender_email: sender,
        subject: parsed.subject || message.envelope?.subject || "",
        body: parsed.text?.trim() || stripHtml(String(parsed.html || "")).trim(),
        intent: classifyIntent(`${parsed.subject || ""}\n${parsed.text || ""}`),
      });

      if (created.imported) result.imported++;
      else result.skipped++;
    }
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }

  return result;
}

function stripHtml(html: string) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

function classifyIntent(text: string) {
  const normalized = text.toLowerCase();
  if (/unsubscribe|stop emailing|remove me/.test(normalized)) return "unsubscribe";
  if (/interested|sounds good|book|meeting|call|schedule|yes/.test(normalized)) return "positive";
  if (/price|pricing|cost|question|how much/.test(normalized)) return "questions";
  return "open";
}
