const express = require("express");
const request = require("supertest");
const {
  requireApiKey,
  requireDocsAuth,
} = require("../../src/middleware/auth");

const app = express();
app.get("/protected", requireApiKey("API_KEY"), (req, res) => {
  res.json({ ok: true });
});
app.get("/docs", requireDocsAuth, (req, res) => {
  res.send("docs");
});

describe("Authentication middleware", () => {
  beforeAll(() => {
    process.env.API_KEY = "test-api-key";
  });

  describe("API keys", () => {
    it("rejects a missing key", async () => {
      const res = await request(app).get("/protected");

      expect(res.status).toBe(401);
    });

    it("accepts the configured key", async () => {
      const res = await request(app)
        .get("/protected")
        .set("x-api-key", "test-api-key");

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });
  });

  describe("Swagger Basic Auth", () => {
    it("requires credentials", async () => {
      const res = await request(app).get("/docs");

      expect(res.status).toBe(401);
      expect(res.headers["www-authenticate"]).toContain("Basic");
    });

    it("accepts the configured credentials", async () => {
      const res = await request(app)
        .get("/docs")
        .auth(process.env.API_DOCS_USER, process.env.API_DOCS_PASSWORD);

      expect(res.status).toBe(200);
      expect(res.text).toBe("docs");
    });
  });
});
