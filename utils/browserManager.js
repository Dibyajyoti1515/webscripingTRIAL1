const puppeteer = require("puppeteer");

let browser = null;

const AMAZON_UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

async function getBrowser() {

    if (browser) return browser;

    if (browser && browser.isConnected()) {
        console.log("♻️ Reusing existing Amazon browser");
        return browser;
    }

    console.log("🚀 Launching Amazon browser instance...");

    browser = await puppeteer.launch({
        headless: "new",
        defaultViewport: null,
        args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--window-size=1440,900",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            "--disable-background-networking",
            "--disable-sync",
            "--disable-extensions",
            "--disable-notifications",
            "--disable-popup-blocking",
            "--disable-translate",
            "--disable-infobars",
            "--mute-audio",
            "--blink-settings=imagesEnabled=false"
        ]
    });


    const context = browser.defaultBrowserContext();
    await context.overridePermissions("https://www.amazon.in", []);

    browser.on("targetcreated", async target => {
        if (target.type() === "page") {
            const page = await target.page();
            if (page) {
                await page.setUserAgent(AMAZON_UA);
                console.log("🕶️ Amazon User-Agent applied to new page");
            }
        }
    });

    return browser;
}

process.on("SIGINT", async () => {
    console.log("Closing Amazon browser...");
    if (browser) await browser.close();
    process.exit(0);
});

module.exports = { getBrowser };
