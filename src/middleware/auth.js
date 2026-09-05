const crypto = require("crypto");

const API_KEY_ENV = Object.freeze({
  GENERAL: "API_KEY",
});

const SWAGGER_ENDPOINT_KEYS = Object.freeze({
  "/api/contracts/compile": { post: API_KEY_ENV.GENERAL },
  "/api/contracts/deploy": { post: API_KEY_ENV.GENERAL },
  "/api/contracts/status": { get: API_KEY_ENV.GENERAL },
  "/api/aircraft/register": { post: API_KEY_ENV.GENERAL },
  "/api/aircraft/{id}": { get: API_KEY_ENV.GENERAL },
  "/api/aircraft/tail/{tail}": { get: API_KEY_ENV.GENERAL },
  "/api/parts/register": { post: API_KEY_ENV.GENERAL },
  "/api/parts/install": { post: API_KEY_ENV.GENERAL },
  "/api/parts/remove/temporary": { post: API_KEY_ENV.GENERAL },
  "/api/parts/remove/permanent": { post: API_KEY_ENV.GENERAL },
  "/api/parts/return": { post: API_KEY_ENV.GENERAL },
  "/api/parts/{id}": { get: API_KEY_ENV.GENERAL },
  "/api/parts/serial/{serialNumber}": { get: API_KEY_ENV.GENERAL },
  "/api/parts/{id}/movements": { get: API_KEY_ENV.GENERAL },
  "/api/verify/tx/{hash}": { get: API_KEY_ENV.GENERAL },
  "/api/verify/aircraft": { post: API_KEY_ENV.GENERAL },
  "/api/verify/part": { post: API_KEY_ENV.GENERAL },
  "/api/verify/movements": { post: API_KEY_ENV.GENERAL },
  "/api/verify/batch": { post: API_KEY_ENV.GENERAL },
});

function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") {
    return false;
  }

  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");

  return (
    leftBuffer.length === rightBuffer.length &&
    crypto.timingSafeEqual(leftBuffer, rightBuffer)
  );
}

function requireApiKey(envName) {
  return (req, res, next) => {
    const expectedKey = process.env[envName];
    const receivedKey = req.get("x-api-key");

    if (!expectedKey || !safeEqual(receivedKey, expectedKey)) {
      return res.status(401).json({ error: "Invalid API key" });
    }

    next();
  };
}

function requireDocsAuth(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, encodedCredentials] = authorization.split(" ");

  if (scheme !== "Basic" || !encodedCredentials) {
    res.set("WWW-Authenticate", 'Basic realm="API Documentation"');
    return res.status(401).send("Authentication required");
  }

  let credentials;
  try {
    credentials = Buffer.from(encodedCredentials, "base64").toString("utf8");
  } catch {
    credentials = "";
  }

  const separatorIndex = credentials.indexOf(":");
  const username = separatorIndex >= 0 ? credentials.slice(0, separatorIndex) : "";
  const password = separatorIndex >= 0 ? credentials.slice(separatorIndex + 1) : "";

  if (!safeEqual(username, process.env.API_DOCS_USER) || !safeEqual(password, process.env.API_DOCS_PASSWORD)) {
    res.set("WWW-Authenticate", 'Basic realm="API Documentation"');
    return res.status(401).send("Invalid credentials");
  }

  next();
}

function validateSecurityConfig() {
  const requiredVariables = ["API_DOCS_USER", "API_DOCS_PASSWORD", ...Object.values(API_KEY_ENV)];
  const missingVariables = requiredVariables.filter((name) => {
    const value = process.env[name];
    return !value || value.startsWith("replace-with-");
  });

  if (missingVariables.length > 0) {
    throw new Error(`Missing security configuration: ${missingVariables.join(", ")}`);
  }
}

function addSwaggerSecurity(spec) {
  spec.components = spec.components || {};
  spec.components.securitySchemes = Object.fromEntries(
    Object.values(API_KEY_ENV).map((envName) => [envName, {
      type: "apiKey",
      in: "header",
      name: "x-api-key",
      description: `API key configurada en ${envName}`,
    }])
  );

  for (const [path, methods] of Object.entries(SWAGGER_ENDPOINT_KEYS)) {
    for (const [method, envName] of Object.entries(methods)) {
      if (spec.paths?.[path]?.[method]) {
        const operation = spec.paths[path][method];
        operation.security = [{ [envName]: [] }];
        operation.responses = operation.responses || {};
        operation.responses["401"] = {
          description: "API key missing or invalid",
        };
      }
    }
  }

  return spec;
}

module.exports = {
  API_KEY_ENV,
  addSwaggerSecurity,
  requireApiKey,
  requireDocsAuth,
  validateSecurityConfig,
};
