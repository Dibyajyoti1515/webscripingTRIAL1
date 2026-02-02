const { scrapeAmazon } = require("./amazonScraper");
const { emitToRequest } = require("../utils/socketManager");
const { updateProgress } = require("../utils/progressManager");

async function normalizeIntelligenceResponse(intelligenceResponse, requestId) {
    const rawConfig =
        intelligenceResponse?.data?.result?.result?.product_extraction_response;

    if (!rawConfig) {
        throw new Error("Invalid intelligence response structure");
    }

    console.log("Raw Product Config:", rawConfig);
    updateProgress(requestId, 0.5, "product configuration set", emitToRequest);

    const productList = Array.isArray(rawConfig.product)
        ? rawConfig.product.flat(Infinity).filter(Boolean)
        : [rawConfig.product];

    if (!productList.length) {
        throw new Error("No products received from intelligence API");
    }

    console.log("Products to scrape:", productList);
    updateProgress(requestId, 1, `productList: ${productList}`, emitToRequest);

    const colorMatrix = Array.isArray(rawConfig.color)
        ? rawConfig.color
        : [];

    const allResults = [];

    for (let index = 0; index < productList.length; index++) {
        const productName = productList[index];

        // 🎨 Pick color set for this product index
        const productColors = Array.isArray(colorMatrix[index])
            ? colorMatrix[index]
            : [];

        updateProgress(
            requestId,
            0.3,
            `productName: ${productName}, colors: ${productColors.join(", ") || "none"}`,
            emitToRequest
        );

        const productConfig = {
            ...rawConfig,
            product: productName,
            color: productColors   // ✅ per-product colors injected
        };

        console.log("Product Config:", productConfig);
        updateProgress(requestId, 0.3, `Product Config prepared`, emitToRequest);

        try {
            updateProgress(requestId, 0.1, "Amazon Scraping start", emitToRequest);
            updateProgress(requestId, 0.2, "Scraping in progress...", emitToRequest);

            const products = await scrapeAmazon(productConfig, requestId);

            if (Array.isArray(products)) {
                allResults.push(...products);
            } else if (products) {
                allResults.push(products);
            }

        } catch (scrapeError) {
            console.error("Scrape failed for:", productName, scrapeError.message);
        }
    }

    return allResults;
}

module.exports = { normalizeIntelligenceResponse };
