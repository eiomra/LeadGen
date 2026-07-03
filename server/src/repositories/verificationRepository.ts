import { query } from "../db/pool.js";

export async function saveVerification(input: {
  lead_id?: string;
  email: string;
  syntax_valid: boolean;
  domain_valid: boolean;
  mx_found: boolean;
  mailbox_status: string;
  risk: string;
}) {
  await query(
    `
    INSERT INTO verification_results
    (lead_id, email, syntax_valid, domain_valid, mx_found, mailbox_status, risk)
    VALUES ($1,$2,$3,$4,$5,$6,$7)
    `,
    [
      input.lead_id ?? null,
      input.email,
      input.syntax_valid,
      input.domain_valid,
      input.mx_found,
      input.mailbox_status,
      input.risk,
    ]
  );
}
