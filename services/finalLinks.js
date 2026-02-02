const puppeteer = require("puppeteer");
const { emitToRequest } = require("../utils/socketManager");
const { updateProgress } = require("../utils/progressManager");
const { getBrowser } = require("../utils/browserManager");


function extractProductSlug(url) {
    try {
        const match = url.match(/amazon\.in\/([^/]+)\/dp\//i);
        return match ? match[1].toLowerCase() : null;
    } catch {
        return null;
    }
}

async function FinalAmazonLinks(productUrls = [], requestId) {
    console.log("URLs received:", productUrls.length);

    updateProgress(requestId, 1, `final url recived...`, emitToRequest);

    if (!Array.isArray(productUrls) || productUrls.length === 0) {
        throw new Error("productUrls must be a non-empty array");
    }

    productUrls = [...new Set(productUrls)];
    console.log("Unique URLs:", productUrls.length);

    const browser = await getBrowser();
    const page = await browser.newPage();

    const uniqueSlugSet = new Set(); 
    const results = [];

    for (let i = 0; i < productUrls.length; i++) {
        const url = productUrls[i];
        const slug = extractProductSlug(url);

        updateProgress(requestId, 0.3, `searching: ${url}`, emitToRequest);

        if (!slug) {
            console.log("Invalid product URL, skipping:", url);
            continue;
        }

        if (uniqueSlugSet.has(slug)) {
            console.log("Duplicate product skipped:", slug);
            continue;
        }

        uniqueSlugSet.add(slug);

        console.log(`Scraping [${i + 1}/${productUrls.length}] → ${slug}`);

        try {
            await page.goto(url, {
                waitUntil: "domcontentloaded",
                timeout: 60000
            });

            const isCaptcha = await page.evaluate(() => {
                return document.body.innerText.toLowerCase().includes("captcha");
            });

            if (isCaptcha) {
                throw new Error("Blocked by CAPTCHA");
            }

            await page.waitForSelector("#productTitle", { timeout: 15000 });

            const productData = await page.evaluate(() => {
                const name =
                    document.querySelector("#productTitle")?.innerText.trim() || null;

                const priceWhole =
                    document.querySelector(".a-price-whole")?.innerText
                        .replace(/[^\d]/g, "")
                        .trim() || null;

                const priceSymbol =
                    document.querySelector(".a-price-symbol")?.innerText.trim() || "₹";
                const price = priceWhole ? `${priceSymbol}${priceWhole}` : null;

                const about = Array.from(
                    document.querySelectorAll("#feature-bullets ul li span")
                )
                    .map(el => el.innerText.trim())
                    .filter(Boolean);

                const reviews = Array.from(
                    document.querySelectorAll(
                        "#cm-cr-dp-review-list .review-text-content span"
                    )
                )
                    .slice(0, 5)
                    .map(el => el.innerText.trim())
                    .filter(Boolean);

                const img = document.querySelector("#imgTagWrapperId img");
                const image = img
                    ? {
                        thumbnail: img.getAttribute("src"),
                        highRes: img.getAttribute("data-old-hires")
                    }
                    : null;

                return { name, price, about, reviews, image };
            });

            results.push({
                url,
                slug,
                ...productData
            });

        } catch (err) {
            console.error("Failed to scrape:", slug, err.message);

            uniqueSlugSet.delete(slug);

            results.push({
                url,
                slug,
                error: "Scraping failed"
            });
        }
    }

    console.log("All unique products scraped!");

    if (page && !page.isClosed()) {
        await page.close();
        console.log("Page closed");
    }

    return results;
}

module.exports = {
    FinalAmazonLinks
};
