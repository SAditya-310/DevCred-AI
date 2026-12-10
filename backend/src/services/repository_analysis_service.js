const githubService = require("./github_service");

const REPOSITORY_ANALYSIS_CONCURRENCY = 10;

async function analyzeRepositories(username, repositories) {
  const analyzed = [];

  for (
    let index = 0;
    index < repositories.length;
    index += REPOSITORY_ANALYSIS_CONCURRENCY
  ) {
    const batch = repositories.slice(
      index,
      index + REPOSITORY_ANALYSIS_CONCURRENCY
    );

    const results = await Promise.all(
      batch.map(async repo => {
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
          language: repo.language,
          languages,
          recentCommitCount: commits.length,
          readmeContent,
          updated_at: repo.updated_at
        };
      })
    );

    analyzed.push(...results);
  }

  return analyzed;
}

module.exports = { analyzeRepositories };
