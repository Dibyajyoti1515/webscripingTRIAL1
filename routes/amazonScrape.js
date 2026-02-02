const express = require("express");

const router = express.Router();

router.post("/api/amazon-scrape", async (req, res) => {
    try {
        const filters = req.body;

        const products = await scrapeAmazon(filters);

        res.json({
            success: true,
            count: products.length,
            data: products
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            error: "Scraping failed"
        });
    }
});

module.exports = router;