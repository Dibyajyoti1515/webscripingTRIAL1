const express = require("express");

const router = express.Router();

router.get("/api/colors", async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.status(400).json({ error: "Missing query" });

        const colors = await scrapeColors(query);

        res.json({
            query,
            count: Object.keys(colors).length,
            colors
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to scrape colors" });
    }
});

module.exports = router;