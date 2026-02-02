const axios = require("axios");

const SEMANTIC_API = "http://127.0.0.1:8080/api/semantic/rank";

async function rankProducts(payload) {
    console.log("📤 Sending to Semantic Ranker...");
    console.log("👤 Profile length:", payload.user_profile.length);
    console.log("🛒 Products:", payload.products.length);

    const response = await axios.post(SEMANTIC_API, payload, {
        timeout: 30000
    });

    return response.data;
}

module.exports = { rankProducts };
