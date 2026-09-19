const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");
const VerificationService = require("../services/verification");
const { API_KEY_ENV, requireApiKey } = require("../middleware/auth");

/**
 * @swagger
 * /api/verify/tx/{hash}:
 *   get:
 *     summary: Verificar una transacción en blockchain
 *     tags: [Verification]
 *     parameters:
 *       - in: path
 *         name: hash
 *         required: true
 *         schema:
 *           type: string
 *         description: Hash de la transacción
 *     responses:
 *       200:
 *         description: Resultado de verificación
 */
router.get("/tx/:hash", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const result = await VerificationService.verifyTransaction(req.params.hash);
    res.json(result);
  } catch (error) {
    console.error("Verify transaction error:", error);
    res.status(500).json({ error: "Verification failed", details: error.message });
  }
});

/**
 * @swagger
 * /api/verify/aircraft:
 *   post:
 *     summary: Verificar registro de aeronave contra blockchain
 *     tags: [Verification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - aircraftId
 *               - expectedData
 *             properties:
 *               aircraftId:
 *                 type: integer
 *               expectedData:
 *                 type: object
 *                 properties:
 *                   model:
 *                     type: string
 *                   aircraft:
 *                     type: string
 *                   dn:
 *                     type: string
 *                   customer:
 *                     type: string
 *                   active:
 *                     type: boolean
 *     responses:
 *       200:
 *         description: Resultado de verificación
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/aircraft",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("aircraftId").isNumeric().withMessage("aircraftId must be a number"),
    body("expectedData").isObject().withMessage("expectedData must be an object"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { aircraftId, expectedData } = req.body;
      const result = await VerificationService.verifyAircraft(aircraftId, expectedData);
      res.json(result);
    } catch (error) {
      console.error("Verify aircraft error:", error);
      res.status(500).json({ error: "Verification failed", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/verify/part:
 *   post:
 *     summary: Verificar registro de pieza contra blockchain
 *     tags: [Verification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - expectedData
 *             properties:
 *               partId:
 *                 type: integer
 *               expectedData:
 *                 type: object
 *                 properties:
 *                   serialNumber:
 *                     type: string
 *                   partNumber:
 *                     type: string
 *                   status:
 *                     type: string
 *                   currentAircraftId:
 *                     type: integer
 *     responses:
 *       200:
 *         description: Resultado de verificación
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/part",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("partId").isNumeric().withMessage("partId must be a number"),
    body("expectedData").isObject().withMessage("expectedData must be an object"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { partId, expectedData } = req.body;
      const result = await VerificationService.verifyPart(partId, expectedData);
      res.json(result);
    } catch (error) {
      console.error("Verify part error:", error);
      res.status(500).json({ error: "Verification failed", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/verify/movements:
 *   post:
 *     summary: Verificar historial de movimientos contra blockchain
 *     tags: [Verification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - expectedMovements
 *             properties:
 *               partId:
 *                 type: integer
 *               expectedMovements:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     movementType:
 *                       type: string
 *                     operator:
 *                       type: string
 *                     workArea:
 *                       type: string
 *     responses:
 *       200:
 *         description: Resultado de verificación
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/movements",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("partId").isNumeric().withMessage("partId must be a number"),
    body("expectedMovements").isArray().withMessage("expectedMovements must be an array"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { partId, expectedMovements } = req.body;
      const result = await VerificationService.verifyMovements(partId, expectedMovements);
      res.json(result);
    } catch (error) {
      console.error("Verify movements error:", error);
      res.status(500).json({ error: "Verification failed", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/verify/batch:
 *   post:
 *     summary: Verificar múltiples entidades contra blockchain
 *     tags: [Verification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               aircrafts:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     data:
 *                       type: object
 *               parts:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     data:
 *                       type: object
 *     responses:
 *       200:
 *         description: Resultado de verificación batch
 */
router.post("/batch", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const result = await VerificationService.verifyBatch(req.body);
    res.json(result);
  } catch (error) {
    console.error("Verify batch error:", error);
    res.status(500).json({ error: "Verification failed", details: error.message });
  }
});

module.exports = router;
