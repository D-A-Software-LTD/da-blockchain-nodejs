const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");
require("dotenv").config();
const {
  addSwaggerSecurity,
  requireDocsAuth,
  validateSecurityConfig,
} = require("./middleware/auth");

const contractsRouter = require("./routes/contracts");
const aircraftRouter = require("./routes/aircraft");
const partsRouter = require("./routes/parts");
const verifyRouter = require("./routes/verify");
const BlockchainService = require("./services/blockchain");

const app = express();
const PORT = process.env.PORT || 3000;

validateSecurityConfig();

app.use(helmet());
app.use(cors());
app.use(morgan("combined"));
app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Aeronautical Inventory Blockchain API",
      version: "1.0.0",
      description: "Microservicio para compilar, deployar e interactuar con smart contracts en L-Net",
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
        description: "Development server",
      },
    ],
  },
  apis: ["./src/routes/*.js"],
};

const swaggerSpec = addSwaggerSecurity(swaggerJsdoc(swaggerOptions));
app.use("/api-docs", requireDocsAuth, swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/api/contracts", contractsRouter);
app.use("/api/aircraft", aircraftRouter);
app.use("/api/parts", partsRouter);
app.use("/api/verify", verifyRouter);

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

async function init() {
  try {
    await BlockchainService.init();
    console.log("Blockchain service initialized");
  } catch (error) {
    console.warn("Blockchain service initialization failed:", error.message);
    console.warn("Contract interaction will not be available until initialization succeeds");
  }
}

init().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API docs available at http://localhost:${PORT}/api-docs`);
  });
});

module.exports = app;
