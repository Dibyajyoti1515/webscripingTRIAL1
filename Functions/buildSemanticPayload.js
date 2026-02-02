function buildSemanticPayload(allResults, userProfileText) {
    const products = allResults.map((item, index) => ({
        id: item.id || index,
        name: item.name || "",
        about: Array.isArray(item.about) ? item.about.slice(0, 5) : [],
        reviews: Array.isArray(item.reviews) ? item.reviews.slice(0, 5) : []
    }));

    return {
        user_profile: userProfileText,
        products
    };
}



module.exports = { buildSemanticPayload };