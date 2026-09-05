const express = require("express");
const router = express.Router();
const BlockchainService = require("../services/blockchain");
const { API_KEY_ENV, requireApiKey } = require("../middleware/auth");

/**
 * @swagger
 * /api/contracts/compile:
 *   post:
 *     summary: Compilar contratos smart
 *     tags: [Contracts]
 *     responses:
 *       200:
 *         description: Contratos compilados exitosamente
 *       500:
 *         description: Error en compilación
 */
router.post("/compile", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const result = await BlockchainService.compileContract();
    res.json(result);
  } catch (error) {
    console.error("Compilation error:", error);
    res.status(500).json({ error: "Compilation failed", details: error.message });
  }
});

/**
 * @swagger
 * /api/contracts/deploy:
 *   post:
 *     summary: Deployar contrato a la red
 *     tags: [Contracts]
 *     responses:
 *       200:
 *         description: Contrato deployado exitosamente
 *       500:
 *         description: Error en deploy
 */
router.post("/deploy", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const result = await BlockchainService.deployContract();
    res.json(result);
  } catch (error) {
    console.error("Deployment error:", error);
    res.status(500).json({ error: "Deployment failed", details: error.message });
  }
});

/**
 * @swagger
 * /api/contracts/status:
 *   get:
 *     summary: Estado del servicio blockchain
 *     tags: [Contracts]
 *     responses:
 *       200:
 *         description: Estado del servicio
 */
router.get("/status", requireApiKey(API_KEY_ENV.GENERAL), (req, res) => {
  res.json({
    initialized: BlockchainService.isInitialized,
    network: BlockchainService.network,
  });
});

module.exports = router;
