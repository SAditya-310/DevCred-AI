
require("dotenv").config();

const {
  verifySkills
} = require("./services/gemini_service");

async function testGemini() {
  try {
    const claimedSkills = [
      "JavaScript",
      "React",
      "Python",
      "MongoDB"
    ];

    const evidence = [
      {
        skill: "JavaScript",
        repositories: [
          {
            name: "task-manager",
            languageMatch: true,
            textMatch: true
          }
        ],
        evidenceCount: 1
      },
      {
        skill: "React",
        repositories: [
          {
            name: "task-manager",
            languageMatch: false,
            textMatch: true
          }
        ],
        evidenceCount: 1
      },
      {
        skill: "Python",
        repositories: [
          {
            name: "data-analysis",
            languageMatch: true,
            textMatch: true
          }
        ],
        evidenceCount: 1
      },
      {
        skill: "MongoDB",
        repositories: [],
        evidenceCount: 0
      }
    ];

    const result = await verifySkills(
      claimedSkills,
      evidence
    );

    console.log(
      JSON.stringify(result, null, 2)
    );

  } catch (error) {
    console.error("Gemini test failed:", error.message);
  }
}

testGemini();
