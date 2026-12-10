
const BASE_URL = "https://api.github.com";
const PAGE_SIZE = 100;
const MAX_REPOSITORIES = 1000;

const headers = {
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
  "X-GitHub-Api-Version": "2022-11-28"
};

// Reusable GitHub API request function
async function githubRequest(endpoint) {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    headers
  });

  if (!response.ok) {
    const error = new Error(
      `GitHub API error: ${response.status}`
    );

    error.status = response.status;
    throw error;
  }

  return response.json();
}

// 1. Fetch developer profile
async function getUserProfile(username) {
  return githubRequest(`/users/${encodeURIComponent(username)}`);
}

// 2. Fetch public repositories
async function getRepositories(
  username,
  totalCount = 20
) {
  const repositoryLimit = Math.min(
    Math.max(0, Number(totalCount) || 0),
    MAX_REPOSITORIES
  );
  const pageCount = Math.ceil(repositoryLimit / PAGE_SIZE);

  if (pageCount === 0) return [];

  const pages = await Promise.all(
    Array.from({ length: pageCount }, (_, index) =>
      githubRequest(
        `/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=${PAGE_SIZE}&page=${index + 1}`
      )
    )
  );

  return pages.flat().slice(0, repositoryLimit);
}

// 3. Fetch languages used in a repository
async function getRepositoryLanguages(owner, repo) {
  return githubRequest(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`
  );
}

// 4. Fetch recent commits
async function getRepositoryCommits(owner, repo) {
  try {
    return await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=10`
    );
  } catch (error) {
    if (error.status === 409) return [];
    throw error;
  }
}

// 5. Fetch README
async function getRepositoryReadme(owner, repo) {
  try {
    return await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`
    );
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

async function getReadmeContent(owner, repo) {
  const readme = await getRepositoryReadme(owner, repo);

  if (!readme) return "";

  const response = await fetch(readme.download_url, {
    headers
  });

  if (!response.ok) return "";

  const content = await response.text();

  return content.slice(0, 5000);
}

module.exports = {
  getUserProfile,
  getRepositories,
  getRepositoryLanguages,
  getRepositoryCommits,
  getRepositoryReadme,
  getReadmeContent
};
