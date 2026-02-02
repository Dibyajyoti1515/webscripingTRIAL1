const puppeteer = require("puppeteer");
const { scrapeColors } = require("./scrapeColorsJS");
const { processAmazonUrls } = require("./productCollector");
const { FinalAmazonLinks } = require("./finalLinks");
const { emitToRequest } = require("../utils/socketManager");
const { updateProgress } = require("../utils/progressManager");

const ratingMap = {
    4: "p_72:1318476031",
    3: "p_72:1318477031",
    2: "p_72:1318478031",
    1: "p_72:1318479031"
};

const discountMap = {
    10: "p_n_pct-off-with-tax:2665399031",
    20: "p_n_pct-off-with-tax:2665400031",
    30: "p_n_pct-off-with-tax:2665401031",
    40: "p_n_pct-off-with-tax:2665402031",
    50: "p_n_pct-off-with-tax:2665403031"
};

async function buildAmazonUrl(filters, requestId) {
    const keyword = encodeURIComponent(filters.product.trim());
    const baseSearchUrl = `https://www.amazon.in/s?k=${keyword}`;
    const params = new URLSearchParams();

    updateProgress(requestId, 0.4, `Base search URL: ${baseSearchUrl}`, emitToRequest);

    const rh = [];
    const amazonUrl = [];

    if (filters.price) {
        const min = filters.price.min * 100;
        const max = filters.price.max * 100;
        rh.push(`p_36:${min}-${max}`);
    }

    if (filters.rating?.min) {
        rh.push(ratingMap[filters.rating.min]);
    }

    if (filters.discount?.min) {
        rh.push(discountMap[filters.discount.min]);
    }

    if (rh.length) {
        params.set("rh", rh.join(","));
    }

    if (filters.sortBy === "price_low_to_high") {
        params.set("s", "price-asc-rank");
    }

    if (Array.isArray(filters.color) && filters.color.length > 0) {

        let colorData = await scrapeColors(filters.product);

        if (!Array.isArray(colorData)) {
            colorData = [];
        }

        const wantedColors = filters.color.map(c => c.toLowerCase());
        let matchedCount = 0;

        for (const item of colorData) {
            if (!item?.url) continue;

            if (!item.color) {
                amazonUrl.push(`${item.url}&${params.toString()}`);
                matchedCount++;
                continue;
            }

            if (wantedColors.includes(item.color.toLowerCase())) {
                amazonUrl.push(`${item.url}&${params.toString()}`);
                matchedCount++;
            }
        }

        if (matchedCount === 0) {
            amazonUrl.push(`${baseSearchUrl}&${params.toString()}`);
        }

    } else {
        amazonUrl.push(`${baseSearchUrl}&${params.toString()}`);
    }


    return amazonUrl;
}

async function scrapeAmazon(filters, requestId) {
    updateProgress(requestId, 1, "Generating URLs...", emitToRequest);

    const urls = await buildAmazonUrl(filters, requestId);

    updateProgress(requestId, 1, "Starting scraping...", emitToRequest);

    console.log("Generated URLs:", urls);

    const allLinks = await processAmazonUrls(urls, requestId);
    const result = await FinalAmazonLinks(allLinks, requestId);

    return result;
}

module.exports = { scrapeAmazon };
