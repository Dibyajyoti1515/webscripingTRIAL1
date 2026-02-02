const puppeteer = require("puppeteer");

let browserInstance = null;

async function getBrowser() {
    if (browserInstance) return browserInstance;

    console.log("Launching persistent browser...");

    browserInstance = await puppeteer.launch({
        headless: true,
        defaultViewport: null,
        userDataDir: "./ig-profile",
        args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--window-size=1440,900",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            "--disable-background-networking",
            "--disable-sync",
            "--disable-extensions"
        ],
    });

    return browserInstance;
}

module.exports = { getBrowser };