const express = require("express");
const router = express.Router();
const axios = require("axios");

const ProfileCache = require("../models/ProfileCache");
const { rankProducts } = require("../services/semanticService.js");
const { emitToRequest } = require("../utils/socketManager");
const { instaScraping } = require("../services/instaScraping");
const { normalizeIntelligenceResponse } = require("../services/normalizeIntelligenceResponse");
const { startProgressLoop } = require("../Functions/startProgressLoop")
const { buildSemanticPayload } = require("../Functions/buildSemanticPayload.js");

const {
    initProgress,
    updateProgress,
    completeProgress
} = require("../utils/progressManager");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));


router.get("/api/insta", async (req, res) => {
    const { username, requestId } = req.query;

    if (!requestId) {
        return res.status(400).json({
            success: false,
            error: "requestId is required"
        });
    }

    if (!username) {
        return res.status(400).json({
            success: false,
            error: "username is required",
        });
    }

    if (typeof username !== "string") {
        return res.status(400).json({
            success: false,
            error: "username must be a string"
        });
    }

    if (!/^[a-zA-Z0-9._]+$/.test(username)) {
        return res.status(400).json({
            success: false,
            error: "Invalid username"
        });
    }

    const cachedProfile = await ProfileCache.findOne({ username });

    if (cachedProfile) {
        emitToRequest(requestId, "progress", { message: "🔍 Validating username", progress: 5 });
        await sleep(300);
        emitToRequest(requestId, "progress", { message: "🌐 Connecting to Instagram", progress: 12 });
        await sleep(300);
        emitToRequest(requestId, "progress", { message: "📥 Fetching profile metadata", progress: 22 });
        emitToRequest(requestId, "progress", { message: "🧹 Normalizing raw signals", progress: 34 });
        emitToRequest(requestId, "progress", { message: "🧠 Extracting interests & intent", progress: 48 });
        emitToRequest(requestId, "progress", { message: "📊 Building semantic payload", progress: 60 });
        emitToRequest(requestId, "progress", { message: "⚖️ Ranking products by relevance", progress: 72 });
        emitToRequest(requestId, "progress", { message: "🛒 Fetching top recommendations", progress: 84 });
        emitToRequest(requestId, "progress", { message: "✨ Polishing final results", progress: 92 });
        await sleep(300);
        emitToRequest(requestId, "progress", { message: "✅ Ready to deliver", progress: 98 });
        await sleep(300);
        await sleep(300);

        completeProgress(requestId, emitToRequest);
        return res.json({
            success: true,
            cached: true,
            count: cachedProfile.data.length,
            data: cachedProfile.data
        });
    }


    const profileUrl = `https://www.instagram.com/${username}/`;
    let page;

    try {
        initProgress(requestId);
        updateProgress(requestId, 0, "Starting Instagram scraping...", emitToRequest);
        updateProgress(requestId, 0, `Searching ${profileUrl}`, emitToRequest);

        const graphqlRawResponses = await instaScraping(profileUrl, requestId);
        console.log(graphqlRawResponses);

        if (graphqlRawResponses === null || graphqlRawResponses.length === 0) {

            return res.status(404).json({
                success: false,
                error: "Profile is not avilable"
            });
        }

        let bio = graphqlRawResponses[0]?.user?.biography;

        if (!bio || bio.trim().length === 0) {
            bio = "No biography available";

            // ✅ Safe deep assignment
            if (graphqlRawResponses?.[0]?.user) {
                graphqlRawResponses[0].user.biography = bio;
            }
        }



        try {
            console.log("Sending data to Intelligence API...");
            updateProgress(requestId, 0.2, "Sending data to Intelligence engine...", emitToRequest);

            const progressTimer = startProgressLoop(requestId);
            let intelligenceResponse;
            let attempts = 0;
            const MAX_ATTEMPTS = 2;

            try {
                while (attempts < MAX_ATTEMPTS) {
                    attempts++;

                    try {
                        console.log(`🧠 Intelligence API attempt ${attempts}`);

                        intelligenceResponse = await axios.post(
                            "http://127.0.0.1:8080/api/profile/intelligence",
                            {
                                data: graphqlRawResponses
                            },
                            {
                                timeout: 27000,
                                headers: {
                                    "Content-Type": "application/json"
                                }
                            }
                        );

                        const validData =
                            intelligenceResponse?.data?.result?.result;

                        if (validData) {
                            console.log("✅ Intelligence API succeeded");
                            break;
                        }

                        console.warn("⚠️ Intelligence API returned empty data");

                    } catch (err) {
                        console.warn(
                            `⚠️ Intelligence API attempt ${attempts} failed:`,
                            err.message
                        );
                    }

                    if (attempts < MAX_ATTEMPTS) {
                        console.log("🔁 Retrying Intelligence API...");
                    }
                }

            } finally {
                clearInterval(progressTimer);
            }

            if (!intelligenceResponse?.data?.result?.result) {
                return res.status(500).json({
                    success: false,
                    message: "Intelligence API failed after 2 attempts"
                });
            }


            // console.log("Intelligence API response received", intelligenceResponse.data.result.result.profile_analyzer_response);

            updateProgress(requestId, 0.5, "Intelligence processing completed", emitToRequest);
            updateProgress(requestId, 0.8, "Calling product Scraper", emitToRequest);

            allResults = await normalizeIntelligenceResponse(intelligenceResponse, requestId);

            const profileText =
                intelligenceResponse?.data?.result?.result?.profile_analyzer_response;

            if (!profileText) {
                throw new Error("profile_analyzer_response not found");
            }

            // console.log("Profile Text:", profileText);

            const payload = buildSemanticPayload(allResults, profileText);
            const rankedIds = await rankProducts(payload);
            console.log(rankedIds);

            const sortedResults = rankedIds
                .map(id => allResults[id])
                .filter(Boolean);

            // console.log(sortedResults);
            completeProgress(requestId, emitToRequest);

            await ProfileCache.create({
                username,
                data: sortedResults
            });

            return res.json({
                success: true,
                count: sortedResults.length,
                data: sortedResults
            });


        } catch (error) {
            console.error("Intelligence pipeline failed:", error.message);

            return res.status(500).json({
                success: false,
                message: "Failed to process intelligence pipeline",
                error: error.message
            });
        }

    } catch (error) {
        console.error("Scrape error:", error.message);

        return res.status(500).json({
            success: false,
            error: error.message,
        });

    } finally {
        if (page) await page.close();
    }
});


module.exports = router;