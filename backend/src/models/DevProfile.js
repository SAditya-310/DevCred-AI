
const mongoose = require("mongoose");

const developerProfileSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: false
        },
        resumeData: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        githubUsername: {
            type: String,
            required: true,
            trim: true
        },

        githubUrl: {
            type: String
        },

        resumeText: {
            type: String
        },

        claimedSkills: [{
            type: String,
            trim: true
        }],

        repositoriesAnalyzed: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model(
    "DeveloperProfile",
    developerProfileSchema
);
