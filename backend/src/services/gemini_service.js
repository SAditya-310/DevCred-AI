
const API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

async function verifySkills(claimedSkills, evidence) {
  const prompt = `
You are a strict technical skill verification engine.

Evaluate developer skill claims using ONLY the supplied
GitHub repository evidence.

CLAIMED SKILLS:
${JSON.stringify(claimedSkills)}

GITHUB EVIDENCE:
${JSON.stringify(evidence)}

VERIFICATION RULES:

1. Evaluate every claimed skill independently.

2. Classify each skill as:
   - verified
   - partially_verified
   - unverified

3. A programming language match indicates evidence
   of language usage, NOT necessarily proficiency.

4. README mentions and repository descriptions alone
   are weak evidence.

5. Repository popularity, stars and forks must NOT
   increase confidence or determine proficiency.

6. Never assume that owning or having a repository
   proves the developer personally implemented it.

7. GitHub repositories alone do not establish advanced
   Git proficiency.

8. A Linux-related repository alone does not establish
   Linux administration proficiency.

9. If evidence is insufficient, use partially_verified
   or unverified.

10. Never invent repositories, commits or evidence.

11. Confidence must be between 0 and 100 and reflect
    evidence strength, not popularity.

12. Every supporting repository must exist in the
    supplied evidence for that particular skill.

13. Evaluate all claimed skills. Do not omit any.

14. Return an overall assessment summary.

IMPORTANT:
GitHub evidence demonstrates publicly observable activity.
It does not conclusively establish individual contribution,
professional experience or complete technical proficiency.
`;

  const response = await fetch(
    `${API_URL}?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              summary: {
                type: "STRING"
              },
              claims: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    skill: {
                      type: "STRING"
                    },
                    verificationStatus: {
                      type: "STRING",
                      enum: [
                        "verified",
                        "partially_verified",
                        "unverified"
                      ]
                    },
                    confidence: {
                      type: "NUMBER"
                    },
                    explanation: {
                      type: "STRING"
                    },
                    supportingRepositories: {
                      type: "ARRAY",
                      items: {
                        type: "STRING"
                      }
                    }
                  },
                  required: [
                    "skill",
                    "verificationStatus",
                    "confidence",
                    "explanation",
                    "supportingRepositories"
                  ]
                }
              }
            },
            required: [
              "summary",
              "claims"
            ]
          }
        }
      })
    }
  );

  if (!response.ok) {
    const errorData = await response.json();

    throw new Error(
      errorData.error?.message ||
      "Gemini API request failed"
    );
  }

  const data = await response.json();

  const generatedText =
    data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

  if (!generatedText) {
    throw new Error("Gemini returned an empty response");
  }

  const result = JSON.parse(generatedText);

  // Validate Gemini output
  if (
    !Array.isArray(result.claims) ||
    result.claims.length !== claimedSkills.length
  ) {
    throw new Error("Invalid assessment response from Gemini");
  }

  const evidenceMap = new Map(
    evidence.map(item => [
      item.skill.toLowerCase(),
      new Set(
        item.repositories.map(repo => repo.name)
      )
    ])
  );

  for (const claim of result.claims) {
    if (
      !["verified", "partially_verified", "unverified"]
        .includes(claim.verificationStatus) ||
      !Number.isFinite(claim.confidence) ||
      claim.confidence < 0 ||
      claim.confidence > 100
    ) {
      throw new Error("Invalid skill assessment generated");
    }

    const availableRepositories =
      evidenceMap.get(claim.skill.toLowerCase());

    if (!availableRepositories) {
      throw new Error("Gemini returned an unknown skill");
    }

    claim.supportingRepositories =
      claim.supportingRepositories.filter(
        repo => availableRepositories.has(repo)
      );
  }

  return result;
}

async function extractResumeData(resumeText) {
  const prompt = `
You are a resume information extraction system.

Extract structured information from the resume provided below.

RULES:
1. Extract only information explicitly present in the resume.
2. Do not invent skills, experience, projects, or qualifications.
3. Extract technical skills from both the Technical Skills section
   and project technology stacks.
4. Remove duplicate skills.
5. Preserve project descriptions accurately.
6. Use null for missing individual fields.
7. Return valid JSON matching the requested structure.

RESUME:
${resumeText}
`;

  const response = await fetch(
    `${API_URL}?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING", nullable: true },
              email: { type: "STRING", nullable: true },

              education: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    degree: { type: "STRING" },
                    institution: { type: "STRING" },
                    duration: { type: "STRING" },
                    cgpa: { type: "STRING", nullable: true },
                  },
                  required: [
                    "degree",
                    "institution",
                    "duration",
                  ],
                },
              },

              skills: {
                type: "ARRAY",
                items: { type: "STRING" },
              },

              projects: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    name: { type: "STRING" },
                    description: { type: "STRING" },
                    technologies: {
                      type: "ARRAY",
                      items: { type: "STRING" },
                    },
                  },
                  required: [
                    "name",
                    "description",
                    "technologies",
                  ],
                },
              },

              experience: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    role: { type: "STRING" },
                    organization: { type: "STRING" },
                    duration: { type: "STRING" },
                  },
                  required: [
                    "role",
                    "organization",
                    "duration",
                  ],
                },
              },

              achievements: {
                type: "ARRAY",
                items: { type: "STRING" },
              },
            },
            required: [
              "education",
              "skills",
              "projects",
              "experience",
              "achievements",
            ],
          },
        },
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Gemini resume extraction failed"
    );
  }

  const generatedText =
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("");

  if (!generatedText) {
    throw new Error("Gemini returned an empty response");
  }

  return JSON.parse(generatedText);
}


module.exports = { verifySkills, extractResumeData };
