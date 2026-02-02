const mongoose = require("mongoose");

const ProfileCacheSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, unique: true, index: true },
        data: { type: Object, required: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("ProfileCache", ProfileCacheSchema);
