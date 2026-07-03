import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { getSettings } from "../repositories/settingsRepository.js";

export async function sendMail(input: { to: string; subject: string; html?: string; text?: string }) {
  const settings = await getSettings(true);
  const host = settings.smtp_host || env.SMTP_HOST;
  const port = Number(settings.smtp_port || env.SMTP_PORT);
  const user = settings.smtp_user || settings.smtp_username || env.SMTP_USER;
  const pass = settings.smtp_pass || env.SMTP_PASS;
  const from = settings.smtp_from || settings.smtp_from_email || env.SMTP_FROM || user;

  if (!host || !user || !pass || !from) {
    throw new Error("SMTP settings are incomplete.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const result = await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    text: input.text || stripHtml(input.html || ""),
    html: input.html,
  });

  return { success: true, message_id: result.messageId };
}

function stripHtml(html: string) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");
}
