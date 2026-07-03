import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../http/errors.js";
import { sendMail } from "../services/mailService.js";

export const emailRoutes = Router();

emailRoutes.post(
  "/test",
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        to: z.string().email(),
        subject: z.string().optional(),
        text: z.string().optional(),
        html: z.string().optional(),
      })
      .parse(req.body);
    res.json(
      await sendMail({
        to: input.to,
        subject: input.subject || "LeadGen System test email",
        text: input.text || "Your SMTP settings work.",
        html: input.html,
      })
    );
  })
);
