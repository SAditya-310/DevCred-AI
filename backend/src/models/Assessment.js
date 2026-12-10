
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

      explanation: String,

      evidence: [{
        repository: String,
        description: String,
        relevance: String
      }]
    }],

    overallScore: {
      type: Number,
      min: 0,
      max: 100
    },

    summary: String,

    processingTime: Number
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "Assessment",
  assessmentSchema
);
