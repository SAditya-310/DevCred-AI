
const { PDFParse } = require("pdf-parse");

async function extractResumeText(buffer) {
  let parser;

  try {
    parser = new PDFParse({ data: buffer });

    const result = await parser.getText();

    const text = result.text?.trim();

    if (!text) {
      throw new Error(
        "No extractable text found. The PDF may be scanned."
      );
    }

    return {
      text,
      totalPages: result.total,
    };
  } finally {
    if (parser) {
      await parser.destroy();
    }
  }
}

module.exports = { extractResumeText };
