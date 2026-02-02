function normalizeProducts(productField) {
    if (Array.isArray(productField)) {
        return productField.flat(Infinity).filter(Boolean);
    }
    return [productField];
}

module.exports = { normalizeProducts };