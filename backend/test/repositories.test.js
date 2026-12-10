const assert = require("node:assert/strict");
const { after, test } = require("node:test");

const githubService = require("../src/services/github_service");
const { extractEvidence } = require("../src/services/evidence_service");
const {
  analyzeRepositories
} = require("../src/services/repository_analysis_service");

const originalFetch = global.fetch;

after(() => {
  global.fetch = originalFetch;
});

test("fetches all pages for a 550-repository profile", async () => {
  const requestedPages = [];

  global.fetch = async url => {
    const parsedUrl = new URL(url);
    const page = Number(parsedUrl.searchParams.get("page"));
    requestedPages.push(page);

    const count = page < 6 ? 100 : 50;
    const repositories = Array.from(
      { length: count },
      (_, index) => ({
        name: `repository-${page}-${index}`,
        language: "JavaScript"
      })
    );

    return {
      ok: true,
      json: async () => repositories
    };
  };

  const repositories = await githubService.getRepositories(
    "sample-user",
    550
  );

  assert.equal(repositories.length, 550);
  assert.deepEqual(requestedPages.sort((a, b) => a - b), [
    1, 2, 3, 4, 5, 6
  ]);

  const [javascriptEvidence] = extractEvidence(
    repositories,
    ["JavaScript"]
  );
  assert.equal(javascriptEvidence.evidenceCount, 550);
});

test("matches primary language metadata for repository scans", () => {
  const [result] = extractEvidence(
    [
      {
        name: "typed-app",
        description: "An application",
        language: "TypeScript"
      }
    ],
    ["TypeScript"]
  );

  assert.equal(result.evidenceCount, 1);
  assert.equal(result.repositories[0].languageMatch, true);
});

test("deeply analyzes all repositories in a 550-repository batch", async t => {
  const originalMethods = {
    getRepositoryLanguages: githubService.getRepositoryLanguages,
    getRepositoryCommits: githubService.getRepositoryCommits,
    getReadmeContent: githubService.getReadmeContent
  };
  const calls = {
    languages: 0,
    commits: 0,
    readmes: 0
  };

  t.after(() => {
    Object.assign(githubService, originalMethods);
  });

  githubService.getRepositoryLanguages = async () => {
    calls.languages += 1;
    return { JavaScript: 100 };
  };
  githubService.getRepositoryCommits = async () => {
    calls.commits += 1;
    return [{ sha: "fixture-commit" }];
  };
  githubService.getReadmeContent = async () => {
    calls.readmes += 1;
    return "JavaScript fixture README";
  };

  const sourceRepositories = Array.from(
    { length: 550 },
    (_, index) => ({
      name: `repository-${index}`,
      language: "JavaScript"
    })
  );
  const analyzed = await analyzeRepositories(
    "sample-user",
    sourceRepositories
  );

  assert.equal(analyzed.length, 550);
  assert.deepEqual(calls, {
    languages: 550,
    commits: 550,
    readmes: 550
  });
  assert.equal(analyzed[0].recentCommitCount, 1);
  assert.equal(analyzed[0].readmeContent, "JavaScript fixture README");

  const [javascriptEvidence] = extractEvidence(
    analyzed,
    ["JavaScript"]
  );
  assert.equal(javascriptEvidence.evidenceCount, 550);
  assert.equal(javascriptEvidence.totalCommits, 550);
});
