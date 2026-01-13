const express = require("express");
const cors = require("cors");
const puppeteer = require("puppeteer");
const axios = require("axios");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3000;
let browserInstance = null;
let isLoggedIn = false;

console.log("🔑 X_BEARER_TOKEN:", process.env.X_BEARER_TOKEN ? "LOADED ✅" : "MISSING ❌");


/**
 * POST /scrape
 * body: { url: "https://www.instagram.com/username/" }
 */


function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function extractUsernameFromUrl(url) {
    try {
        const cleanUrl = url.split("?")[0];      // remove query params
        const parts = cleanUrl.split("/").filter(Boolean);
        return parts[parts.length - 1];          // last part is username
    } catch {
        return null;
    }
}

async function getBrowser() {
    if (browserInstance) return browserInstance;

    console.log("🚀 Launching persistent browser...");

    browserInstance = await puppeteer.launch({
        headless: true,                  // change to true after first login
        defaultViewport: null,
        userDataDir: "./ig-profile",      // ⭐ persists login session
        args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
        ],
    });

    return browserInstance;
}

async function ensureLoggedIn(browser) {
    const page = await browser.newPage();

    await page.goto("https://www.instagram.com/", {
        waitUntil: "networkidle2",
    });

    const isLoginPage = page.url().includes("/accounts/login");

    if (isLoginPage) {
        console.log("🔐 LOGIN REQUIRED");
        console.log("👉 Please login manually in the opened browser.");
        console.log("👉 Enter OTP from your email once.");
        console.log("👉 After login, DO NOT close the browser.");

        // ⏳ wait until user logs in manually
        while (true) {
            await page.waitForTimeout(3000);
            const url = page.url();
            if (!url.includes("/accounts/login")) break;
        }

        console.log("✅ Login detected. Session saved.");
    } else {
        console.log("✅ Already logged in.");
    }

    await page.close();
}

function extractImportantGraphqlData(graphqlRawResponses) {
    const result = {
        userViewer: null,
        userTimeline: null,
    };

    for (const entry of graphqlRawResponses) {
        const payload = entry?.data?.data;
        if (!payload) continue;

        // 👤 USER / VIEWER DATA
        if ((payload.user || payload.viewer) && !result.userViewer) {
            const bios = [];
            const bio_links = payload.user.bio_links;

            if (bio_links != null) {
                for (const bio of bio_links) {
                    const title = bio?.title;
                    const url = bio?.url;
                    if (title && url) {
                        bios.push({ title, url });
                    }
                }
            }

            result.userViewer = {
                username: payload.user.username || null,
                biography: payload.user.biography || null,
                category: payload.user.category || null,
                follower_count: payload.user.follower_count || null,
                following_count: payload.user.following_count || null,
                profile_pic_url: payload.user.profile_pic_url || null,
                is_business: payload.user.is_business || null,
                full_name: payload.user.full_name || null,
                city_name: payload.user.city_name || null,
                bio_links: bios,
            };
        }

        // 🧵 USER TIMELINE FEED
        if (
            payload.xdt_api__v1__feed__user_timeline_graphql_connection &&
            !result.userTimeline
        ) {
            const captions = [];

            for (const entry of graphqlRawResponses) {
                const edges =
                    entry?.data?.data
                        ?.xdt_api__v1__feed__user_timeline_graphql_connection
                        ?.edges || [];

                for (const edge of edges) {
                    const text = edge?.node?.caption?.text;
                    if (text && !captions.includes(text)) {
                        captions.push(text);   // dedupe
                    }
                }
            }

            result.userTimeline = captions;
        }
    }

    return result;
}





// app.post("/scrape", async (req, res) => {
//     const { url } = req.body;

//     if (!url) {
//         return res.status(400).json({ error: "URL is required" });
//     }

//     let page;
//     const username = extractUsernameFromUrl(url);

//     const apiUrl = `https://www.instagram.com/api/v1/users/web_profile_info/?username=${username}`;

//     try {
//         const browser = await getBrowser();
//         await ensureLogin(browser);

//         page = await browser.newPage();

//         let instagramData = null;
//         let instagramData2 = null;

//         page.on("response", async (response) => {
//             try {
//                 const responseUrl = response.url();

//                 if (
//                     responseUrl.includes("graphql") ||
//                     responseUrl.includes("web_profile_info")
//                 ) {
//                     const text = await response.text();

//                     if (text.includes("biography") && text.includes("follower_count")) {
//                         const json = JSON.parse(text);
//                         const user = json?.data?.user;

//                         if (user) {
//                             instagramData = {
//                                 username: user.username,
//                                 full_name: user.full_name,
//                                 biography: user.biography,
//                                 follower_count: user.follower_count,
//                                 following_count: user.following_count,
//                                 media_count: user.media_count,
//                                 profile_pic: user.profile_pic_url,
//                                 category: user.category,
//                                 is_verified: user.is_verified,

//                                 // 👇 full raw object if you want EVERYTHING
//                                 raw: user
//                             };

//                             console.log("✅ Instagram data captured", instagramData);
//                         }

//                         await delay(1500);


//                         if (response.url().includes("/api/v1/users/web_profile_info")) {
//                             const json = await response.json();
//                             const user = json?.data?.user;

//                             if (user) {
//                                 instagramData2 = extractUser(user);
//                                 console.log("✅ /scrap2 captured Instagram data");
//                             }
//                         }
//                     }
//                 }

//                 const cookies = await page.cookies();

//                 // Find csrftoken
//                 const csrfCookie = cookies.find(c => c.name === "csrftoken");
//                 const csrfToken = csrfCookie ? csrfCookie.value : null;

//                 // Build cookie header string
//                 const cookieHeader = cookies
//                     .map(c => `${c.name}=${c.value}`)
//                     .join("; ");

//                 console.log("🔐 CSRF Token:", csrfToken);

//                 const responseData = await axios.get(apiUrl, {
//                     headers: {
//                         // "accept": "*/*",
//                         // "user-agent":
//                         //     "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
//                         // "x-csrftoken": csrfToken,
//                         // "x-ig-app-id": "936619743392459",
//                         // "x-requested-with": "XMLHttpRequest",
//                         // "referer": `https://www.instagram.com/${username}/`,
//                         "cookie": cookieHeader
//                     }
//                 });

//                 const userData = responseData.data?.data?.user;
//                 instagramData2 = userData;

//             } catch (err) {
//                 console.log(err);
//             }
//         });

//         console.log("🌍 Opening:", url);
//         await page.goto(url, {
//             waitUntil: "networkidle2",
//             timeout: 60000,
//         });

//         // await page.waitForTimeout(6000);

//         if (!instagramData) {
//             throw new Error("Instagram data not captured");
//         }

//         await browser.close();

//         return res.json({
//             success: true,
//             data: { instagramData, instagramData2 },
//         });

//     } catch (error) {
//         console.error("❌ Scraping error:", error.message);
//         if (browser) await browser.close();

//         return res.status(500).json({
//             success: false,
//             error: error.message,
//         });
//     }
// });

app.get("/scrape", async (req, res) => {
    const { username } = req.query;

    if (!username) {
        return res.status(400).json({
            success: false,
            error: "username query parameter is required",
        });
    }

    if (!/^[a-zA-Z0-9._]+$/.test(username)) {
        return res.status(400).json({
            success: false,
            error: "Invalid username format",
        });
    }

    const profileUrl = `https://www.instagram.com/${username}/`;
    let page;

    try {
        const browser = await getBrowser();
        await ensureLoggedIn(browser);

        page = await browser.newPage();

        let graphqlHitCount = 0;
        let graphqlRawResponses = [];

        page.on("response", async (response) => {
            const responseUrl = response.url();

            if (responseUrl.includes("/graphql/query")) {
                graphqlHitCount++;
                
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
                    }

                    const edges =
                        payload?.xdt_api__v1__feed__user_timeline_graphql_connection?.edges || [];

                    for (const edge of edges) {
                        const caption = edge?.node?.caption?.text;
                        if (caption) {
                            record.captions.push(caption);
                        }
                    }

                    if (record.user || record.captions.length > 0) {
                        graphqlRawResponses.push(record);
                        console.log("✅ Stored optimized GraphQL record");
                    }

                } catch (parseErr) {
                    console.warn(`⚠️ GraphQL parse failed`);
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

        console.log("🌍 Opening:", profileUrl);
        await page.goto(profileUrl, {
            waitUntil: "networkidle2",
            timeout: 60000,
        });

        return res.json({
            success: true,
            data: graphqlRawResponses,
        });

    } catch (error) {
        console.error("❌ Scrape error:", error.message);

        return res.status(500).json({
            success: false,
            error: error.message,
        });

    } finally {
        if (page) await page.close();   // ✅ close only page
    }
});


app.get("/dataX", async (req, res) => {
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
        console.error("❌ X API Error:", error.response?.data || error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch data from X",
            error: error.response?.data || error.message
        });
    }
});


app.listen(PORT, () => {
    console.log(`🚀 Scraper running at http://localhost:${PORT}`);
});
