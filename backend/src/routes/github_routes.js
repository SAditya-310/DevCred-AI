
const express = require("express");

const router = express.Router();

const {
  analyzeGithubProfile
} = require("../controllers/github_controller");

router.get(
  "/analyze/:username",
  analyzeGithubProfile
);

module.exports = router;
