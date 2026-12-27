
const mongoose = require("mongoose");

const assessmentSchema = new mongoose.Schema(
  {
    developerProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DeveloperProfile",
      required: false
    },

    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending"
    },

    accessTokenHash: {
      type: String,
      required: true,
      select: false
    },

    jobError: String,
    currentStage: String,
    stageStartedAt: Date,
    processingStartedAt: Date,
    phaseTimings: [{
      phase: String,
      durationMs: Number,
      status: {
        type: String,
        enum: ["completed", "failed"]
      }
    }],
    githubUsername: String,
    githubName: String,
    githubUrl: String,
    publicRepos: Number,
    repositoriesScanned: {
      type: Number,
      default: 0
    },
    repositoriesDetailed: {
      type: Number,
      default: 0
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
