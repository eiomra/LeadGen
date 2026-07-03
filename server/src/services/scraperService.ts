import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { env } from "../config/env.js";
import type { ScrapeResult } from "../types.js";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g;

export async function scrapeSites(urls: string[], maxPages = 4, delaySeconds = 0): Promise<ScrapeResult[]> {
  const executablePath = findBrowserExecutable();
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  try {
    const results: ScrapeResult[] = [];
    for (const url of urls) {
      results.push(await scrapeSite(browser, normalizeUrl(url), maxPages, delaySeconds));
    }
    return results;
  } finally {
    await browser.close();
  }
}

function findBrowserExecutable() {
  return firstExisting([
    env.CHROME_EXECUTABLE_PATH,
    ...findPlaywrightChromiumExecutables(),
    ...systemBrowserCandidates(),
  ]);
}

function findPlaywrightChromiumExecutables() {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  if (!base || !fs.existsSync(base)) return [];

  const entries = fs
    .readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^chromium(_headless_shell)?-\d+$/.test(entry.name))
    .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }));

  return entries.flatMap((entry) => {
    const root = path.join(base, entry.name);
    return [
      path.join(root, "chrome-headless-shell-win64", "chrome-headless-shell.exe"),
      path.join(root, "chrome-win64", "chrome.exe"),
      path.join(root, "chrome-linux", "chrome"),
      path.join(root, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"),
    ];
  });
}

function systemBrowserCandidates() {
  const localAppData = process.env.LOCALAPPDATA || "";
  const programFiles = process.env.PROGRAMFILES || "";
  const programFilesX86 = process.env["PROGRAMFILES(X86)"] || "";
  const home = process.env.HOME || "";

  return [
    path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
    path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"),
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    path.join(home, "Applications", "Google Chrome.app", "Contents", "MacOS", "Google Chrome"),
  ];
}

function firstExisting(candidates: Array<string | undefined>) {
  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

async function scrapeSite(browser: Awaited<ReturnType<typeof chromium.launch>>, url: string, maxPages: number, delaySeconds: number): Promise<ScrapeResult> {
  const origin = new URL(url).origin;
  const queue = [url];
  const visited = new Set<string>();
  const emails = new Set<string>();
  const phones = new Set<string>();
  let contactPage = "";

  while (queue.length > 0 && visited.size < maxPages) {
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    const page = await browser.newPage();
    try {
      await page.goto(current, { waitUntil: "domcontentloaded", timeout: 15000 });
      const text = await page.locator("body").innerText({ timeout: 5000 }).catch(() => "");
      const html = await page.content().catch(() => "");
      for (const email of `${text}\n${html}`.match(EMAIL_RE) ?? []) emails.add(email.toLowerCase());
      for (const phone of text.match(PHONE_RE) ?? []) phones.add(phone.replace(/\s+/g, " ").trim());
      if (!contactPage && /contact|about|team/i.test(current)) contactPage = current;
      const links = await page.locator("a").evaluateAll((anchors) =>
        anchors.map((anchor) => (anchor as HTMLAnchorElement).href).filter(Boolean)
      );
      for (const link of links) {
        if (!link.startsWith(origin)) continue;
        if (/contact|about|team/i.test(link) && !visited.has(link)) queue.push(link);
      }
    } catch {
      // Ignore failed pages and keep the job moving.
    } finally {
      await page.close();
    }
    if (delaySeconds > 0 && queue.length > 0 && visited.size < maxPages) await delay(delaySeconds * 1000);
  }

  const confidence = Math.min(98, 45 + (emails.size ? 35 : 0) + (phones.size ? 10 : 0) + (contactPage ? 10 : 0));
  return {
    website: new URL(url).hostname,
    email: [...emails][0],
    phone: [...phones][0],
    contact_page: contactPage,
    confidence,
    status: emails.size ? "add_lead" : "review",
    raw: { pages_read: visited.size, emails: [...emails], phones: [...phones] },
  };
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeUrl(url: string) {
  const trimmed = url.trim();
  if (!trimmed) return "https://example.com";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
