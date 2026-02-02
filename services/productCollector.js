const puppeteer = require("puppeteer");
const { emitToRequest } = require("../utils/socketManager");
const { updateProgress } = require("../utils/progressManager");
const { getBrowser } = require("../utils/browserManager");

async function processAmazonUrls(urls, requestId) {
    console.log("URLs received:", urls);

    updateProgress(requestId, 0.1, "Amazon URL processing started", emitToRequest);

    const browser = await getBrowser();

    const page = await browser.newPage();

    const uniqueLinks = new Set();
    const x = Math.max(1, Math.floor(2 / urls.length));

    for (const url of urls) {
        console.log("Processing:", url);

        updateProgress(requestId, 0.4, `searching: ${url}`, emitToRequest);
        updateProgress(requestId, 0.5, `processing: ${url}`, emitToRequest);

        await page.goto(url, {
            waitUntil: "domcontentloaded",
            timeout: 20000
        });

        await page.waitForSelector(".s-matching-dir", { timeout: 10000 });

        const links = await page.evaluate((limit) => {
            const result = [];
            const items = document.querySelectorAll('div[role="listitem"]');

            for (const item of items) {
                const anchor = item.querySelector('a[href^="/"]');
                if (!anchor) continue;

                const href = anchor.getAttribute("href");
                if (href && href.includes("/dp/")) {
                    const amazonURlss = "https://www.amazon.in" + href;
                    result.push(amazonURlss);
                }

                if (result.length >= limit) break;
            }

            return result;
        }, x);

        for (let i = 0; i < links.length; i++) {
            updateProgress(requestId, 0.3, `Processing: ${links[i]}`, emitToRequest);
        }

        //dupilcates
        for (const link of links) {
            updateProgress(requestId, 0.4, `unique Links URL: ${link}`, emitToRequest);
            uniqueLinks.add(link);
        }
    }

    const allLinks = [...uniqueLinks];

    console.log("Unique links collected:", allLinks.length);

    if (page && !page.isClosed()) {
        await page.close();
        console.log("Page closed");
    }

    return allLinks;
}

module.exports = {
    processAmazonUrls
};
