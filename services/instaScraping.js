const { getBrowser } = require("../services/getBrowser");
const { ensureLoggedIn } = require("../services/ensureLoggedIn");
const { emitToRequest } = require("../utils/socketManager");
const { updateProgress } = require("../utils/progressManager");

async function instaScraping(profileUrl, requestId) {

    const browser = await getBrowser();

    updateProgress(requestId, 0.2, "Seating cookies...", emitToRequest);

    // await ensureLoggedIn(browser);

    page = await browser.newPage();

    let graphqlHitCount = 0;
    let graphqlRawResponses = [];

    page.on("response", async (response) => {
        const responseUrl = response.url();

        if (responseUrl.includes("/graphql/query")) {
            graphqlHitCount++;

            updateProgress(requestId, 0.2, "Finding Instagram profile data...", emitToRequest);

            try {
                const text = await response.text();
                const json = JSON.parse(text);
                const payload = json?.data;

                if (!payload) return;

                const record = {
                    hit: graphqlHitCount,
                    url: responseUrl,
                    user: null,
                    captions: []
                };

                if (payload.user) {
                    const bios = [];
                    const bio_links = payload.user.bio_links || [];

                    for (const bio of bio_links) {
                        const title = bio?.title;
                        const url = bio?.url;
                        if (title && url) {
                            bios.push({ title, url });
                        }
                    }

                    updateProgress(requestId, 0.2, "Instagram profile reach...", emitToRequest);

                    record.user = {
                        username: payload.user.username || null,
                        biography: payload.user.biography || null,
                        category: payload.user.category || null,
                        follower_count: payload.user.follower_count || null,
                        following_count: payload.user.following_count || null,
                        profile_pic_url: payload.user.profile_pic_url || null,
                        is_business: payload.user.is_business || null,
                        full_name: payload.user.full_name || null,
                        city_name: payload.user.city_name || null,
                        bio_links: bios
                    };

                    updateProgress(requestId, 0.2, `Instagram user username: ${record.user.username}`, emitToRequest);
                    updateProgress(requestId, 0.8, `Instagram user biography: ${record.user.biography}`, emitToRequest);
                    updateProgress(requestId, 0.2, `Instagram user follower count: ${record.user.follower_count}`, emitToRequest);
                    updateProgress(requestId, 0.5, `Instagram user following count: ${record.user.following_count}`, emitToRequest);
                }

                const edges =
                    payload?.xdt_api__v1__feed__user_timeline_graphql_connection?.edges || [];

                updateProgress(requestId, 0.6, `Going through the Posts...`, emitToRequest);

                for (const edge of edges) {
                    const caption = edge?.node?.caption?.text;
                    if (caption) {
                        updateProgress(requestId, 0.4, `Captions: ${caption}`, emitToRequest);
                        record.captions.push(caption);
                    }
                }

                updateProgress(requestId, 0.5, `Storing GraphQL record...`, emitToRequest);

                if (record.user || record.captions.length > 0) {
                    graphqlRawResponses.push(record);
                    console.log("Stored GraphQL record");
                }

            } catch (parseErr) {
                console.warn(`GraphQL parse failed`);
            }
        }

    });



    await page.setRequestInterception(true);

    page.on("request", (req) => {
        const type = req.resourceType();

        if (
            type === "image" ||
            type === "media" ||
            type === "font" ||
            type === "stylesheet" ||
            type === "other"
        ) {
            return req.abort();
        }

        req.continue();
    });

    console.log("Opening:", profileUrl);

    emitToRequest(requestId, "progress", {
        message: "Opening Instagram profile...",
        progress: 3,
        timestamp: Date.now()
    });

    await page.goto(profileUrl, {
        waitUntil: "networkidle2",
        timeout: 60000,
    });

    return graphqlRawResponses;
}

module.exports = { instaScraping }

