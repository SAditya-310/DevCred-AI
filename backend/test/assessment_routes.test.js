const assert = require("node:assert/strict");
const express = require("express");
const { once } = require("node:events");
const { test } = require("node:test");

const assessmentRoutes = require("../src/routes/assessment_routes");

const app = express();
app.use("/api/assessments", assessmentRoutes);

test("limits assessment creation while allowing status polling", async t => {
  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => {
      if (error) reject(error);
      else resolve();
    });
  }));

  await once(server, "listening");

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api/assessments`;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(baseUrl, { method: "POST" });
    assert.equal(response.status, 400);
    await response.json();
  }

  const limitedResponse = await fetch(baseUrl, { method: "POST" });
  assert.equal(limitedResponse.status, 429);
  assert.ok(limitedResponse.headers.has("retry-after"));
  assert.deepEqual(await limitedResponse.json(), {
    success: false,
    message: "Too many assessment requests. Please try again later."
  });

  const statusResponse = await fetch(`${baseUrl}/invalid-id`);
  assert.equal(statusResponse.status, 404);
});
