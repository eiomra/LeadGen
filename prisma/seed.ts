import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.user.upsert({
    where: { email: "admin@leadgen.test" },
    update: {},
    create: {
      name: "Admin User",
      email: "admin@leadgen.test",
      passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f",
    },
  });

  const leads = [
    ["Ava", "Reynolds", "ava@brightpath.example", "BrightPath Clinic", "brightpath.example", "(512) 555-0142", "CSV", "Verified", "Dental", 92],
    ["Nina", "Shah", "nina@oakline.example", "Oakline Care", "oakline.example", "(602) 555-0188", "Scraper", "New", "Healthcare", 86],
    ["Cole", "Martin", "cole@harbor.example", "Harbor Wellness", "harborwellness.example", "(303) 555-0119", "JSON", "Queued", "Wellness", 81],
    ["Leo", "Brooks", "leo@summit.example", "Summit Dental", "summitdental.example", "(214) 555-0122", "Manual", "Replied", "Dental", 88],
    ["Iris", "Chen", "iris@modernsmile.example", "Modern Smile Co", "modernsmile.example", "(469) 555-0144", "CSV", "Campaign", "Dental", 78],
    ["Sam", "Patel", "sam@peakcare.example", "Peak Care", "peakcare.example", "(602) 555-0190", "Scraper", "Booked", "Healthcare", 94],
  ] as const;

  for (const lead of leads) {
    await prisma.lead.upsert({
      where: { id: BigInt(leads.indexOf(lead) + 1) },
      update: {},
      create: {
        firstName: lead[0],
        lastName: lead[1],
        email: lead[2],
        company: lead[3],
        website: lead[4],
        phone: lead[5],
        source: lead[6],
        status: lead[7],
        segment: lead[8],
        score: lead[9],
      },
    });
  }

  await prisma.import.createMany({
    data: [
      { fileName: "contacts.csv", fileType: "csv", rowsDetected: 1240, rowsImported: 1104, duplicates: 92, missingEmail: 44 },
      { fileName: "wellness-leads.json", fileType: "json", rowsDetected: 320, rowsImported: 265, duplicates: 39, missingEmail: 16 },
    ],
    skipDuplicates: true,
  });

  const campaign = await prisma.campaign.create({
    data: {
      name: "Dental intro",
      segment: "Dental",
      status: "active",
      steps: {
        create: [
          { stepOrder: 1, delayDays: 0, subject: "Quick idea for {{company}}", body: "Hi {{first_name}}, noticed {{company}} and had a quick growth idea." },
          { stepOrder: 2, delayDays: 3, subject: "Following up", body: "Wanted to send a short follow-up in case this is useful." },
          { stepOrder: 3, delayDays: 6, subject: "Example results", body: "Here is the type of campaign snapshot we usually review." },
          { stepOrder: 4, delayDays: 10, subject: "Worth closing the loop?", body: "Should I close the loop here, or would it be useful to compare notes?" },
        ],
      },
    },
  });

  const scrapeJob = await prisma.scrapeJob.create({
    data: {
      status: "completed",
      settings: { maxPages: 4, urls: ["https://brightpath.example", "https://oakline.example"] },
      completedAt: new Date(),
      results: {
        create: [
          { website: "brightpath.example", email: "hello@brightpath.example", phone: "(512) 555-0142", contactPage: "https://brightpath.example/contact", confidence: 91, status: "add_lead", raw: { pagesRead: 4 } },
          { website: "oakline.example", email: "team@oakline.example", phone: "(602) 555-0188", contactPage: "https://oakline.example/about", confidence: 86, status: "add_lead", raw: { pagesRead: 3 } },
          { website: "modernsmile.example", phone: "(214) 555-0122", contactPage: "https://modernsmile.example/book", confidence: 44, status: "review", raw: { pagesRead: 2 } },
        ],
      },
    },
  });

  const firstLeads = await prisma.lead.findMany({ take: 4, orderBy: { id: "asc" } });
  for (const lead of firstLeads) {
    if (!lead.email) continue;
    await prisma.verificationResult.create({
      data: {
        leadId: lead.id,
        email: lead.email,
        syntaxValid: true,
        domainValid: true,
        mxFound: true,
        mailboxStatus: "not_checked",
        risk: "low",
      },
    });
  }

  for (const lead of firstLeads.slice(0, 3)) {
    if (!lead.email) continue;
    await prisma.outbox.create({
      data: {
        leadId: lead.id,
        campaignId: campaign.id,
        recipientEmail: lead.email,
        subject: `Quick idea for ${lead.company ?? "your team"}`,
        body: `Hi ${lead.firstName ?? "there"}, quick idea...`,
        status: "sent",
        scheduledAt: new Date(),
        sentAt: new Date(),
      },
    });
  }

  const ava = await prisma.lead.findFirst({ where: { email: "ava@brightpath.example" } });
  if (ava?.email) {
    await prisma.inboxMessage.create({
      data: {
        leadId: ava.id,
        senderEmail: ava.email,
        subject: "Re: Quick idea",
        body: "This looks relevant. Can you send a few times for a quick call?",
        intent: "meeting_intent",
      },
    });
  }

  await prisma.setting.createMany({
    data: [
      { key: "smtp_host", value: "" },
      { key: "smtp_port", value: "587" },
      { key: "smtp_user", value: "" },
      { key: "smtp_from", value: "" },
      { key: "daily_send_limit", value: "200" },
      { key: "scraper_max_pages", value: "4" },
    ],
    skipDuplicates: true,
  });

  console.log(`Seed complete. Scrape job ${scrapeJob.id.toString()} created.`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
