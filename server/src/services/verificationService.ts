import dns from "node:dns/promises";

const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

export async function verifyEmail(email: string) {
  const cleaned = email.trim();
  const syntaxValid = EMAIL_RE.test(cleaned);
  let domainValid = false;
  let mxFound = false;
  let mailboxStatus = "unknown";
  let risk = "high";

  if (syntaxValid) {
    const domain = cleaned.split("@").pop()!;
    try {
      const mx = await dns.resolveMx(domain);
      mxFound = mx.length > 0;
      domainValid = true;
    } catch {
      try {
        await dns.lookup(domain);
        domainValid = true;
      } catch {
        domainValid = false;
      }
    }
  }

  if (syntaxValid && mxFound) {
    risk = "low";
    mailboxStatus = "not_checked";
  } else if (syntaxValid && domainValid) {
    risk = "medium";
  } else if (syntaxValid) {
    risk = "review";
  }

  return {
    email: cleaned,
    syntax_valid: syntaxValid,
    domain_valid: domainValid,
    mx_found: mxFound,
    mailbox_status: mailboxStatus,
    risk,
  };
}
