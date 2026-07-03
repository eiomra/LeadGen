from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image


ROOT = Path(__file__).resolve().parent
HTML = ROOT / "ui-mockups.html"
OUTPUT_DIR = ROOT / "docs" / "images" / "screenshots"
FILES = [
    "00-login.jpg",
    "00-sign-up.jpg",
    "01-dashboard-overview.jpg",
    "02-leads-database.jpg",
    "03-import-leads.jpg",
    "04-website-scraper.jpg",
    "05-email-verification.jpg",
    "06-email-campaign-builder.jpg",
    "07-campaign-sending-outbox.jpg",
    "08-inbox-replies.jpg",
    "09-reports-analytics.jpg",
    "10-settings.jpg",
]


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        for index, filename in enumerate(FILES):
            page.goto(f"{HTML.as_uri()}?page={index}", wait_until="networkidle")
            page.screenshot(path=str(OUTPUT_DIR / filename), type="jpeg", quality=94, full_page=False)
        browser.close()

    for filename in FILES:
        with Image.open(OUTPUT_DIR / filename) as img:
            if img.size != (1920, 1080):
                raise RuntimeError(f"{filename} rendered at {img.size}, expected 1920x1080")
    print(f"Rendered {len(FILES)} consistent 1920x1080 JPG mockups.")


if __name__ == "__main__":
    main()
