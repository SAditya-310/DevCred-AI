
const { extractResumeText } =
  require("../services/resume_service");

const githubService =
  require("../services/github_service");

const { extractEvidence } =
  require("../services/evidence_service");

const {
  extractResumeData,
  verifySkills
} = require("../services/gemini_service");

const DeveloperProfile =
  require("../models/DevProfile");

const Assessment =
  require("../models/Assessment");

// Limit simultaneous repository requests
async function mapWithConcurrency(items, limit, callback) {
  const results = [];

  for (let i = 0; i < items.length; i += limit) {
    const batch = items.slice(i, i + limit);

    const batchResults = await Promise.all(
      batch.map(callback)
    );

    results.push(...batchResults);
  }

  return results;
}

async function createAssessment(req, res) {
  const startTime = Date.now();
  let stage = "request validation";

  try {
    // STEP 1: Validate uploaded resume
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF resume"
      });
    }

    // STEP 2: Validate GitHub username
    const username = req.body.username?.trim();

    if (!username) {
      return res.status(400).json({
        success: false,
        message: "GitHub username is required"
      });
    }

    // STEP 3: Extract text from PDF
    stage = "PDF text extraction";
    const pdfResult = await extractResumeText(
      req.file.buffer
    );

    // STEP 4: Extract structured resume information
    stage = "Gemini resume extraction";
    const resumeData = await extractResumeData(
      pdfResult.text
    );

    // STEP 5: Extract and normalize skill claims
    const skills = [
      ...new Set(
        (resumeData.skills || [])
          .filter(skill => typeof skill === "string")
          .map(skill => skill.trim())
          .filter(Boolean)
      )
    ];

    if (skills.length === 0 || skills.length > 30) {
      return res.status(400).json({
        success: false,
        message: "Resume must contain between 1 and 30 identifiable skills"
      });
    }

    // STEP 6: Fetch GitHub profile
    stage = "GitHub profile lookup";
    const githubProfile =
      await githubService.getUserProfile(username);

    // STEP 7: Fetch repositories
    stage = "GitHub repository lookup";
    const repositories =
      await githubService.getRepositories(username);

    // Analyze up to 10 recently updated repositories
    const selectedRepos = repositories.slice(0, 10);

    // STEP 8: Collect repository evidence
    stage = "GitHub repository evidence collection";
    const analyzedRepositories =
      await mapWithConcurrency(
        selectedRepos,
        3,
        async (repo) => {
          const [languages, commits, readmeContent] =
            await Promise.all([
              githubService.getRepositoryLanguages(
                username,
                repo.name
              ),

              githubService.getRepositoryCommits(
                username,
                repo.name
              ),

              githubService.getReadmeContent(
                username,
                repo.name
              )
            ]);

          return {
            name: repo.name,
            description: repo.description,
            stars: repo.stargazers_count,
            forks: repo.forks_count,
            languages,
            recentCommitCount: commits.length,
            readmeContent
          };
        }
      );

    // STEP 9: Generate structured evidence
    const evidence = extractEvidence(
      analyzedRepositories,
      skills
    );

    // STEP 10: Gemini skill verification
    stage = "Gemini skill verification";
    const aiResult = await verifySkills(
      skills,
      evidence
    );

    // STEP 11: Calculate overall score
    const overallScore = Math.round(
      aiResult.claims.reduce(
        (sum, claim) => sum + claim.confidence,
        0
      ) / Math.max(aiResult.claims.length, 1)
    );

    // STEP 12: Save developer profile
    stage = "developer profile save";
    const developerProfile =
      await DeveloperProfile.create({
        githubUsername: githubProfile.login,
        githubUrl: githubProfile.html_url,
        claimedSkills: skills,
        repositoriesAnalyzed: analyzedRepositories.length,
        resumeData
      });

    // STEP 13: Prepare assessment claims
    const assessmentClaims = aiResult.claims.map(
      (claim) => {
        const matchingEvidence = evidence.find(
          item =>
            item.skill.toLowerCase() ===
            claim.skill.toLowerCase()
        );

        return {
          skill: claim.skill,
          verificationStatus:
            claim.verificationStatus,
          confidence: claim.confidence,
          explanation: claim.explanation,

          evidence: (
            matchingEvidence?.repositories || []
          ).map(repo => ({
            repository: repo.name,
            description: repo.description || "",
            relevance: repo.languageMatch
              ? "Language evidence"
              : "Repository text evidence"
          }))
        };
      }
    );

    // STEP 14: Save assessment
    stage = "assessment save";
    const assessment = await Assessment.create({
      developerProfileId: developerProfile._id,
      status: "completed",
      claims: assessmentClaims,
      overallScore,
      summary: aiResult.summary,
      processingTime: Date.now() - startTime
    });

    // STEP 15: Return complete assessment
    return res.status(201).json({
      success: true,
      message: "Developer assessment completed",

      resume: {
        filename: req.file.originalname,
        totalPages: pdfResult.totalPages,
        name: resumeData.name || null,
        email: resumeData.email || null,
        education: resumeData.education || [],
        skills: resumeData.skills || [],
        projects: resumeData.projects || [],
        experience: resumeData.experience || [],
        achievements: resumeData.achievements || []
      },

      developer: {
        username: githubProfile.login,
        name: githubProfile.name,
        githubUrl: githubProfile.html_url,
        publicRepos: githubProfile.public_repos
      },

      assessment: {
        id: assessment._id,
        overallScore: assessment.overallScore,
        summary: assessment.summary,
        claims: assessment.claims,
        processingTime: assessment.processingTime
      }
    });

  } catch (error) {
    console.error("Assessment error:", error);

    return res.status(error.status || 500).json({
      success: false,
      message: `${stage} failed: ${
        error.message || "Unknown error"
      }`
    });
  }
}

module.exports = { createAssessment };
