const express = require("express");
const { rateLimit } = require("express-rate-limit");
const multer = require("multer");

const {
  createAssessment,
  getAssessmentStatus
} = require("../controllers/assessment_controller");

const router = express.Router();

const assessmentCreationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many assessment requests. Please try again later."
  }
});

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
router.post(
  "/",
  assessmentCreationLimiter,
  upload.single("resume"),
  createAssessment
);
router.get("/:id", getAssessmentStatus);

module.exports = router;
