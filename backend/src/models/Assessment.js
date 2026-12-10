
const mongoose = require("mongoose");

const assessmentSchema = new mongoose.Schema(
  {
    developerProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DeveloperProfile",
      required: true
    },

    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending"
    },

    claims: [{
      skill: String,

      verificationStatus: {
        type: String,
        enum: [
          "verified",
          "partially_verified",
          "unverified"
        ]
      },

      confidence: Number,

      evidence: [{
        repository: String,
        description: String,
        relevance: String
      }],

      explanation: String
    }],

    overallScore: {
      type: Number,
      min: 0,
      max: 100
    },

    summary: {
      type: String
    },

    processingTime: {
      type: Number
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "Assessment",
  assessmentSchema
);
