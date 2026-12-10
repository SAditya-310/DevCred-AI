
const { extractEvidence } =
  require("./services/evidence_service");

const repositories = [
  {
    name: "task-manager",
    description: "React and Node.js task manager",
    stars: 10,
    languages: {
      JavaScript: 15000,
      HTML: 2000
    },
    readmeContent: "Built using React and Express",
    recentCommitCount: 8
  },
  {
    name: "data-analysis",
    description: "Python data analysis project",
    stars: 5,
    languages: {
      Python: 10000
    },
    readmeContent: "Uses Pandas and NumPy",
    recentCommitCount: 5
  }
];

const claimedSkills = [
  "JavaScript",
  "React",
  "Python",
  "MongoDB"
];

const result = extractEvidence(
  repositories,
  claimedSkills
);

console.log(JSON.stringify(result, null, 2));
