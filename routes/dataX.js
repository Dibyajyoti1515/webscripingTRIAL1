const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();
const router = express.Router();

router.get("/dataX", async (req, res) => {

    console.log("X_BEARER_TOKEN:", process.env.X_BEARER_TOKEN ? "LOADED" : "MISSING");
    try {
        const { username, limit = 10 } = req.query;

        if (!username) {
            return res.status(400).json({
                success: false,
                message: "username query parameter is required"
            });
        }

        const headers = {
            Authorization: `Bearer ${process.env.X_BEARER_TOKEN}`
        };

        const userUrl = `https://api.twitter.com/2/users/by/username/${username}?user.fields=public_metrics,description,profile_image_url,verified`;

        const userResponse = await axios.get(userUrl, { headers });
        const user = userResponse.data.data;

        const tweetsUrl =
            `https://api.twitter.com/2/users/${user.id}/tweets` +
            `?max_results=${Math.min(limit, 20)}` +
            `&tweet.fields=attachments,text` +
            `&expansions=attachments.media_keys` +
            `&media.fields=url,type`;

        const tweetsResponse = await axios.get(tweetsUrl, { headers });

        const tweets = tweetsResponse.data.data || [];
        const media = tweetsResponse.data.includes?.media || [];

        // Create media lookup map
        const mediaMap = {};
        media.forEach(m => {
            mediaMap[m.media_key] = m;
        });

        const formattedTweets = tweets.map(tweet => {
            const mediaKeys = tweet.attachments?.media_keys || [];

            const images = mediaKeys
                .map(key => mediaMap[key])
                .filter(m => m && m.type === "photo")
                .map(m => m.url);

            return {
                text: tweet.text,
                images
            };
        });

        return res.json({
            success: true,
            username: user.username,
            recentPosts: formattedTweets
        });

    } catch (error) {
        console.error("X API Error:", error.response?.data || error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch data from X",
            error: error.response?.data || error.message
        });
    }
});

module.exports = router;