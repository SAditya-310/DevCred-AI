
const githubService = require("../services/github_service");

async function analyzeGithubProfile(req, res) {
  try {
    const { username } = req.params;

    if (!username) {
      return res.status(400).json({
        success: false,
        message: "GitHub username is required"
      });
    }

    // Fetch profile
    const profile = await githubService.getUserProfile(username);

    // Fetch repositories
    const repositories =
      await githubService.getRepositories(
        username,
        Math.min(profile.public_repos || 0, 20)
      );

    // Analyze repositories
    const analyzedRepositories = await Promise.all(
      repositories.map(async (repo) => {
        const [languages, commits, readme] = await Promise.all([
          githubService.getRepositoryLanguages(
            username,
            repo.name
          ),
          githubService.getRepositoryCommits(
            username,
            repo.name
          ),
          githubService.getRepositoryReadme(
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
          hasReadme: Boolean(readme),
          readmeUrl: readme?.html_url || null
        };
      })
    );

    return res.status(200).json({
      success: true,
      developer: {
        username: profile.login,
        name: profile.name,
        bio: profile.bio,
        followers: profile.followers,
        publicRepos: profile.public_repos,
        githubUrl: profile.html_url
      },
      repositories: analyzedRepositories
    });

  } catch (error) {
    console.error("GitHub analysis error:", error);

    return res.status(error.status || 500).json({
      success: false,
      message: error.status === 404
        ? "GitHub user not found"
        : "Failed to analyze GitHub profile"
    });
  }
}

module.exports = { analyzeGithubProfile };
