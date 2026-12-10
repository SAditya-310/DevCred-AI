
const express = require("express");
const multer = require("multer");

const {
  createAssessment,
  getAssessmentStatus
} = require("../controllers/assessment_controller");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    if (file.mimetype !== "application/pdf") {
      return callback(new Error("Only PDF files are allowed"));
    }

    callback(null, true);
  },
});

// Create assessment using resume + GitHub username
router.post("/", upload.single("resume"), createAssessment);
router.get("/:id", getAssessmentStatus);

module.exports = router;
