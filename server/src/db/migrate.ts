import { query } from "./pool.js";

export async function migrate() {
  await query(`
    CREATE EXTENSION IF NOT EXISTS citext;

    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email CITEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS leads (
      id BIGSERIAL PRIMARY KEY,
      first_name TEXT,
      last_name TEXT,
      email CITEXT,
      company TEXT,
      website TEXT,
      phone TEXT,
      source TEXT NOT NULL DEFAULT 'Manual',
      status TEXT NOT NULL DEFAULT 'New',
      segment TEXT,
      score INTEGER NOT NULL DEFAULT 70,
      raw JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS leads_email_idx ON leads(email);
    CREATE INDEX IF NOT EXISTS leads_status_idx ON leads(status);
    CREATE INDEX IF NOT EXISTS leads_source_idx ON leads(source);

    CREATE TABLE IF NOT EXISTS workspaces (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS imports (
      id BIGSERIAL PRIMARY KEY,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      rows_detected INTEGER NOT NULL DEFAULT 0,
      rows_imported INTEGER NOT NULL DEFAULT 0,
      duplicates INTEGER NOT NULL DEFAULT 0,
      missing_email INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS scrape_jobs (
      id BIGSERIAL PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'queued',
      settings JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      completed_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS scrape_results (
      id BIGSERIAL PRIMARY KEY,
      job_id BIGINT REFERENCES scrape_jobs(id) ON DELETE CASCADE,
      website TEXT NOT NULL,
      email CITEXT,
      phone TEXT,
      contact_page TEXT,
      confidence INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'review',
      raw JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS verification_results (
      id BIGSERIAL PRIMARY KEY,
      lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
      email CITEXT NOT NULL,
      syntax_valid BOOLEAN NOT NULL DEFAULT false,
      domain_valid BOOLEAN NOT NULL DEFAULT false,
      mx_found BOOLEAN NOT NULL DEFAULT false,
      mailbox_status TEXT NOT NULL DEFAULT 'unknown',
      risk TEXT NOT NULL DEFAULT 'review',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      segment TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS campaign_steps (
      id BIGSERIAL PRIMARY KEY,
      campaign_id BIGINT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      step_order INTEGER NOT NULL,
      delay_days INTEGER NOT NULL DEFAULT 0,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS outbox (
      id BIGSERIAL PRIMARY KEY,
      lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
      campaign_id BIGINT REFERENCES campaigns(id) ON DELETE SET NULL,
      recipient_email CITEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      provider_message_id TEXT,
      error TEXT,
      scheduled_at TIMESTAMPTZ,
      sent_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS inbox_messages (
      id BIGSERIAL PRIMARY KEY,
      lead_id BIGINT REFERENCES leads(id) ON DELETE SET NULL,
      message_id TEXT,
      sender_email CITEXT NOT NULL,
      subject TEXT,
      body TEXT,
      intent TEXT NOT NULL DEFAULT 'open',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    ALTER TABLE inbox_messages ADD COLUMN IF NOT EXISTS message_id TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS inbox_messages_message_id_uidx
      ON inbox_messages(message_id)
      WHERE message_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export async function seed() {
  await query(
    `
    INSERT INTO users (name, email, password_hash)
    VALUES
      ('Local User', 'local@example.com', '25bf8e1a2393f1108d37029b3df5593236c755742ec93465bbafa9b290bddcf6'),
      ('Admin User', 'admin@leadgen.test', 'ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f')
    ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
    `
  );

  await query(
    `
    INSERT INTO workspaces (name)
    VALUES ('Default')
    ON CONFLICT (name) DO NOTHING
    `
  );

  const existing = await query<{ count: string }>("SELECT COUNT(*)::text AS count FROM leads");
  if (Number(existing.rows[0]?.count ?? 0) > 0) return;

  await query(
    `
    INSERT INTO leads (first_name, last_name, email, company, website, phone, source, status, segment, score)
    VALUES
      ('Ava', 'Reynolds', 'ava@brightpath.example', 'BrightPath Clinic', 'brightpath.example', '(512) 555-0142', 'CSV', 'Verified', 'Default', 92),
      ('Nina', 'Shah', 'nina@oakline.example', 'Oakline Care', 'oakline.example', '(602) 555-0188', 'Scraper', 'New', 'Default', 86),
      ('Cole', 'Martin', 'cole@harbor.example', 'Harbor Wellness', 'harborwellness.example', '(303) 555-0119', 'JSON', 'Queued', 'Default', 81),
      ('Leo', 'Brooks', 'leo@summit.example', 'Summit Dental', 'summitdental.example', '(214) 555-0122', 'Manual', 'Replied', 'Default', 88),
      ('Iris', 'Chen', 'iris@modernsmile.example', 'Modern Smile Co', 'modernsmile.example', '(469) 555-0144', 'CSV', 'Campaign', 'Default', 78),
      ('Sam', 'Patel', 'sam@peakcare.example', 'Peak Care', 'peakcare.example', '(602) 555-0190', 'Scraper', 'Booked', 'Default', 94)
    `
  );

  const campaign = await query<{ id: string }>(
    "INSERT INTO campaigns (name, segment, status) VALUES ($1, $2, $3) RETURNING id",
    ["Default intro", "Default", "active"]
  );
  const campaignId = campaign.rows[0].id;
  await query(
    `
    INSERT INTO campaign_steps (campaign_id, step_order, delay_days, subject, body)
    VALUES
      ($1, 1, 0, 'Quick idea for {{company}}', 'Hi {{first_name}}, noticed {{company}} and had a quick growth idea.'),
      ($1, 2, 3, 'Following up', 'Wanted to send a short follow-up in case this is useful.'),
      ($1, 3, 6, 'Example results', 'Here is the type of campaign snapshot we usually review.'),
      ($1, 4, 10, 'Worth closing the loop?', 'Should I close the loop here, or would it be useful to compare notes?')
    `,
    [campaignId]
  );

  await query(
    `
    INSERT INTO imports (file_name, file_type, rows_detected, rows_imported, duplicates, missing_email)
    VALUES
      ('contacts.csv', 'csv', 1240, 1104, 92, 44),
      ('wellness-leads.json', 'json', 320, 265, 39, 16)
    `
  );

  const scrapeJob = await query<{ id: string }>(
    `
    INSERT INTO scrape_jobs (status, settings, completed_at)
    VALUES ('completed', '{"maxPages":4,"urls":["https://brightpath.example","https://oakline.example"]}'::jsonb, now())
    RETURNING id
    `
  );
  const scrapeJobId = scrapeJob.rows[0].id;
  await query(
    `
    INSERT INTO scrape_results (job_id, website, email, phone, contact_page, confidence, status, raw)
    VALUES
      ($1, 'brightpath.example', 'hello@brightpath.example', '(512) 555-0142', 'https://brightpath.example/contact', 91, 'add_lead', '{"pages_read":4}'::jsonb),
      ($1, 'oakline.example', 'team@oakline.example', '(602) 555-0188', 'https://oakline.example/about', 86, 'add_lead', '{"pages_read":3}'::jsonb),
      ($1, 'modernsmile.example', NULL, '(214) 555-0122', 'https://modernsmile.example/book', 44, 'review', '{"pages_read":2}'::jsonb)
    `,
    [scrapeJobId]
  );

  await query(
    `
    INSERT INTO verification_results (lead_id, email, syntax_valid, domain_valid, mx_found, mailbox_status, risk)
    SELECT id, email, true, true, true, 'not_checked', 'low'
    FROM leads
    WHERE email IS NOT NULL
    LIMIT 4
    `
  );

  await query(
    `
    INSERT INTO outbox (lead_id, campaign_id, recipient_email, subject, body, status, scheduled_at, sent_at)
    SELECT l.id, $1, l.email, 'Quick idea for ' || COALESCE(l.company, 'your team'), 'Hi ' || COALESCE(l.first_name, 'there') || ', quick idea...', 'sent', now() - interval '1 day', now() - interval '1 day'
    FROM leads l
    WHERE l.email IS NOT NULL
    LIMIT 3
    `,
    [campaignId]
  );

  await query(
    `
    INSERT INTO outbox (lead_id, campaign_id, recipient_email, subject, body, status, scheduled_at)
    SELECT l.id, $1, l.email, 'Following up', 'Wanted to follow up quickly.', 'queued', now() + interval '2 hours'
    FROM leads l
    WHERE l.email IS NOT NULL
    OFFSET 3
    LIMIT 3
    `,
    [campaignId]
  );

  await query(
    `
    INSERT INTO settings (key, value)
    VALUES
      ('smtp_host', ''),
      ('smtp_port', '587'),
      ('smtp_user', ''),
      ('smtp_from', ''),
      ('daily_send_limit', '200'),
      ('scraper_max_pages', '4'),
      ('scraper_delay_seconds', '3')
    ON CONFLICT (key) DO NOTHING
    `
  );
}
