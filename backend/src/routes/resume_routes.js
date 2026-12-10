
const express = require("express");
const multer = require("multer");

const { parseResume } = require("../controllers/resume_controller");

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

router.post("/parse", upload.single("resume"), parseResume);

module.exports = router;
