const crypto = require("node:crypto");
const mongoose = require("mongoose");

const { extractResumeText } =
  require("../services/resume_service");

const githubService =
  require("../services/github_service");

const { extractEvidence } =
  require("../services/evidence_service");

const { analyzeRepositories } =
  require("../services/repository_analysis_service");

const {
  extractResumeData,
  verifySkills
} = require("../services/gemini_service");

const DeveloperProfile =
  require("../models/DevProfile");

const Assessment =
  require("../models/Assessment");

const MAX_AI_EVIDENCE_PER_SKILL = 10;

function hashAccessToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function prepareEvidenceForGemini(evidence) {
  return evidence.map(item => ({
    ...item,
    repositories: [...item.repositories]
      .sort((left, right) => {
        const languageDifference =
          Number(right.languageMatch) - Number(left.languageMatch);

        if (languageDifference !== 0) return languageDifference;
        return Number(right.textMatch) - Number(left.textMatch);
      })
      .slice(0, MAX_AI_EVIDENCE_PER_SKILL)
  }));
}

async function processAssessment({
  assessmentId,
  username,
  resumeBuffer,
  startedAt
}) {
  let stage = "resume and GitHub profile retrieval";

  try {
    const [pdfResult, githubProfile] = await Promise.all([
      extractResumeText(resumeBuffer),
      githubService.getUserProfile(username)
    ]);

    stage = "resume extraction and GitHub repository scan";
    const [resumeData, repositories] = await Promise.all([
      extractResumeData(pdfResult.text),
      githubService.getRepositories(
        username,
        githubProfile.public_repos
      )
    ]);

    const skills = [
      ...new Set(
        (resumeData.skills || [])
          .filter(skill => typeof skill === "string")
          .map(skill => skill.trim())
          .filter(Boolean)
      )
    ];

    if (skills.length === 0 || skills.length > 30) {
      throw new Error(
        "Resume must contain between 1 and 30 identifiable skills"
      );
    }

    stage = "detailed GitHub repository analysis";
    const detailedRepositories = await analyzeRepositories(
      username,
      repositories
    );

    stage = "skill evidence extraction";
    const evidence = extractEvidence(
      detailedRepositories,
      skills
    );

    stage = "Gemini skill verification";
    const aiResult = await verifySkills(
      skills,
      prepareEvidenceForGemini(evidence)
    );

    const overallScore = Math.round(
      aiResult.claims.reduce(
        (sum, claim) => sum + claim.confidence,
        0
      ) / Math.max(aiResult.claims.length, 1)
    );

    stage = "saving assessment";
    const developerProfile = await DeveloperProfile.create({
      githubUsername: githubProfile.login,
      githubUrl: githubProfile.html_url,
      claimedSkills: skills,
      repositoriesAnalyzed: repositories.length,
      resumeData
    });

    const assessmentClaims = aiResult.claims.map(claim => {
      const matchingEvidence = evidence.find(
        item =>
          item.skill.toLowerCase() === claim.skill.toLowerCase()
      );

      return {
        skill: claim.skill,
        verificationStatus: claim.verificationStatus,
        confidence: claim.confidence,
        explanation: claim.explanation,
        evidence: (matchingEvidence?.repositories || [])
          .slice(0, MAX_AI_EVIDENCE_PER_SKILL)
          .map(repo => ({
            repository: repo.name,
            description: repo.description || "",
            relevance: repo.languageMatch
              ? "Language evidence"
              : "Repository text evidence"
          }))
      };
    });

    const completedAt = Date.now();
    await Assessment.findByIdAndUpdate(assessmentId, {
      developerProfileId: developerProfile._id,
      status: "completed",
      githubUsername: githubProfile.login,
      githubName: githubProfile.name,
      githubUrl: githubProfile.html_url,
      publicRepos: githubProfile.public_repos,
      repositoriesScanned: repositories.length,
      repositoriesDetailed: detailedRepositories.length,
      claims: assessmentClaims,
      overallScore,
      summary: aiResult.summary,
      processingTime: completedAt - startedAt,
      jobError: undefined
    });
  } catch (error) {
    const message = `${stage} failed: ${
      error.message || "Unknown error"
    }`;

    console.error("Assessment job failed:", message);

    try {
      await Assessment.findByIdAndUpdate(assessmentId, {
        status: "failed",
        jobError: message,
        processingTime: Date.now() - startedAt
      });
    } catch (saveError) {
      console.error("Could not save failed assessment:", saveError);
    }
  }
}

async function createAssessment(req, res) {
  const startedAt = Date.now();

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF resume"
      });
    }

    const username = req.body.username?.trim().replace(/^@/, "");
    if (!username) {
      return res.status(400).json({
        success: false,
        message: "GitHub username is required"
      });
    }

    const accessToken = crypto.randomBytes(32).toString("hex");
    const assessment = await Assessment.create({
      status: "processing",
      githubUsername: username,
      accessTokenHash: hashAccessToken(accessToken)
    });

    setImmediate(() => {
      void processAssessment({
        assessmentId: assessment._id,
        username,
        resumeBuffer: req.file.buffer,
        startedAt
      });
    });

    const acceptedInMs = Date.now() - startedAt;
    return res.status(202).json({
      success: true,
      status: "processing",
      acceptedInMs,
      message: "Assessment accepted and processing in the background",
      assessment: {
        id: assessment._id
      },
      accessToken
    });
  } catch (error) {
    console.error("Could not accept assessment:", error);

    return res.status(error.status || 500).json({
      success: false,
      message: error.message || "Could not start assessment"
    });
  }
}

async function getAssessmentStatus(req, res) {
  try {
    const { id } = req.params;
    const accessToken = req.get("x-assessment-token");

    if (!mongoose.isValidObjectId(id) || !accessToken) {
      return res.status(404).json({
        success: false,
        message: "Assessment not found"
      });
    }

    const assessment = await Assessment.findById(id)
      .select("+accessTokenHash")
      .lean();

    if (!assessment) {
      return res.status(404).json({
        success: false,
        message: "Assessment not found"
      });
    }

    if (typeof assessment.accessTokenHash !== "string") {
      return res.status(404).json({
        success: false,
        message: "Assessment not found"
      });
    }

    const expectedHash = Buffer.from(
      assessment.accessTokenHash,
      "hex"
    );
    const actualHash = Buffer.from(
      hashAccessToken(accessToken),
      "hex"
    );

    if (
      expectedHash.length !== actualHash.length ||
      !crypto.timingSafeEqual(expectedHash, actualHash)
    ) {
      return res.status(404).json({
        success: false,
        message: "Assessment not found"
      });
    }

    const response = {
      success: true,
      status: assessment.status,
      githubUsername: assessment.githubUsername,
      repositoriesScanned: assessment.repositoriesScanned,
      repositoriesDetailed: assessment.repositoriesDetailed
    };

    if (assessment.status === "failed") {
      response.message = assessment.jobError;
    }

    if (assessment.status === "completed") {
      response.developer = {
        username: assessment.githubUsername,
        name: assessment.githubName,
        githubUrl: assessment.githubUrl,
        publicRepos: assessment.publicRepos
      };
      response.assessment = {
        id: assessment._id,
        overallScore: assessment.overallScore,
        summary: assessment.summary,
        claims: assessment.claims,
        processingTime: assessment.processingTime,
        repositoriesScanned: assessment.repositoriesScanned,
        repositoriesDetailed: assessment.repositoriesDetailed
      };
    }

    return res.status(200).json(response);
  } catch (error) {
    console.error("Assessment status lookup failed:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve assessment status"
    });
  }
}

module.exports = {
  createAssessment,
  getAssessmentStatus
};
