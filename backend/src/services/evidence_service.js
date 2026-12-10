
function normalizeSkill(skill) {
  return skill.toLowerCase().trim();
}

// Prevent accidental substring matches
function matchesSkill(text, skill) {
  const normalized = normalizeSkill(skill);

  // Single-character programming languages
  // such as C must rely on language metadata.
  if (normalized.length === 1) {
    return false;
  }

  const escaped = normalized.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  const regex = new RegExp(
    `(^|[^a-z0-9])${escaped}($|[^a-z0-9])`,
    "i"
  );

  return regex.test(text);
}

function extractEvidence(repositories, claimedSkills) {
  const evidence = {};

  // Initialize evidence for every claimed skill
  claimedSkills.forEach((skill) => {
    evidence[normalizeSkill(skill)] = {
      skill,
      repositories: [],
      totalStars: 0,
      totalCommits: 0,
      evidenceCount: 0
    };
  });

  for (const repo of repositories) {
    const languages = [
      ...Object.keys(repo.languages || {}),
      ...(repo.language ? [repo.language] : [])
    ];

    const searchableText = [
      repo.name,
      repo.description,
      ...(repo.readmeContent ? [repo.readmeContent] : [])
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    for (const skill of claimedSkills) {
      const normalized = normalizeSkill(skill);

      const languageMatch = languages.some(
        (language) =>
          normalizeSkill(language) === normalized
      );

      const textMatch = matchesSkill(
        searchableText,
        skill
      );

      if (languageMatch || textMatch) {
        evidence[normalized].repositories.push({
          name: repo.name,
          description: repo.description,
          stars: repo.stars,
          languageMatch,
          textMatch,
          recentCommitCount: repo.recentCommitCount
        });

        evidence[normalized].totalStars +=
          repo.stars || 0;

        evidence[normalized].totalCommits +=
          repo.recentCommitCount || 0;

        evidence[normalized].evidenceCount++;
      }
    }
  }

  return Object.values(evidence);
}

module.exports = { extractEvidence };
