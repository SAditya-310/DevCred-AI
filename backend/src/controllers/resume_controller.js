
const { extractResumeText } = require("../services/resume_service");
const { extractResumeData } = require("../services/gemini_service");

async function parseResume(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF resume",
      });
    }

    // Stage 1: Extract text from PDF
    const pdfResult = await extractResumeText(req.file.buffer);

    // Stage 2: Extract structured information using Gemini
    const resumeData = await extractResumeData(pdfResult.text);

    return res.status(200).json({
      success: true,
      message: "Resume parsed and analyzed successfully",

      metadata: {
        filename: req.file.originalname,
        totalPages: pdfResult.totalPages,
        characterCount: pdfResult.text.length,
      },

      resume: resumeData,
    });

  } catch (error) {
    console.error("Resume parsing error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Resume processing failed",
    });
  }
}

module.exports = { parseResume };
