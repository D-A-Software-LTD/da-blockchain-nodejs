const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");
const BlockchainService = require("../services/blockchain");
const { API_KEY_ENV, requireApiKey } = require("../middleware/auth");

/**
 * @swagger
 * /api/parts/register:
 *   post:
 *     summary: Registrar una pieza
 *     tags: [Parts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - serialNumber
 *               - partNumber
 *               - operator
 *               - workArea
 *               - note
 *             properties:
 *               serialNumber:
 *                 type: string
 *               partNumber:
 *                 type: string
 *               operator:
 *                 type: string
 *               workArea:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Pieza registrada exitosamente
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/register",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("serialNumber").notEmpty().withMessage("Serial number is required"),
    body("partNumber").notEmpty().withMessage("Part number is required"),
    body("operator").notEmpty().withMessage("Operator is required"),
    body("workArea").notEmpty().withMessage("Work area is required"),
    body("note").notEmpty().withMessage("Note is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { serialNumber, partNumber, operator, workArea, note } = req.body;
      const result = await BlockchainService.sendTransaction("registerPart", [
        serialNumber,
        partNumber,
        operator,
        workArea,
        note,
      ]);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Register part error:", error);
      res.status(500).json({ error: "Failed to register part", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/parts/install:
 *   post:
 *     summary: Instalar una pieza en una aeronave
 *     tags: [Parts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - aircraftId
 *               - operator
 *               - workArea
 *               - note
 *             properties:
 *               partId:
 *                 type: integer
 *               aircraftId:
 *                 type: integer
 *               operator:
 *                 type: string
 *               workArea:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Pieza instalada exitosamente
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/install",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("partId").isNumeric().withMessage("Part ID must be a number"),
    body("aircraftId").isNumeric().withMessage("Aircraft ID must be a number"),
    body("operator").notEmpty().withMessage("Operator is required"),
    body("workArea").notEmpty().withMessage("Work area is required"),
    body("note").notEmpty().withMessage("Note is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { partId, aircraftId, operator, workArea, note } = req.body;
      const result = await BlockchainService.sendTransaction("installPart", [
        partId,
        aircraftId,
        operator,
        workArea,
        note,
      ]);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Install part error:", error);
      res.status(500).json({ error: "Failed to install part", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/parts/remove/temporary:
 *   post:
 *     summary: Remover pieza temporalmente
 *     tags: [Parts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - operator
 *               - workArea
 *               - note
 *             properties:
 *               partId:
 *                 type: integer
 *               operator:
 *                 type: string
 *               workArea:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Pieza removida temporalmente
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/remove/temporary",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("partId").isNumeric().withMessage("Part ID must be a number"),
    body("operator").notEmpty().withMessage("Operator is required"),
    body("workArea").notEmpty().withMessage("Work area is required"),
    body("note").notEmpty().withMessage("Note is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { partId, operator, workArea, note } = req.body;
      const result = await BlockchainService.sendTransaction("removePartTemporary", [
        partId,
        operator,
        workArea,
        note,
      ]);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Remove part temporary error:", error);
      res.status(500).json({ error: "Failed to remove part", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/parts/remove/permanent:
 *   post:
 *     summary: Remover pieza permanentemente
 *     tags: [Parts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - operator
 *               - workArea
 *               - note
 *             properties:
 *               partId:
 *                 type: integer
 *               operator:
 *                 type: string
 *               workArea:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Pieza removida permanentemente
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/remove/permanent",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("partId").isNumeric().withMessage("Part ID must be a number"),
    body("operator").notEmpty().withMessage("Operator is required"),
    body("workArea").notEmpty().withMessage("Work area is required"),
    body("note").notEmpty().withMessage("Note is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { partId, operator, workArea, note } = req.body;
      const result = await BlockchainService.sendTransaction("removePartPermanent", [
        partId,
        operator,
        workArea,
        note,
      ]);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Remove part permanent error:", error);
      res.status(500).json({ error: "Failed to remove part permanently", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/parts/return:
 *   post:
 *     summary: Retornar pieza a inventario
 *     tags: [Parts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - operator
 *               - workArea
 *               - note
 *             properties:
 *               partId:
 *                 type: integer
 *               operator:
 *                 type: string
 *               workArea:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Pieza retornada a inventario
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/return",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("partId").isNumeric().withMessage("Part ID must be a number"),
    body("operator").notEmpty().withMessage("Operator is required"),
    body("workArea").notEmpty().withMessage("Work area is required"),
    body("note").notEmpty().withMessage("Note is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { partId, operator, workArea, note } = req.body;
      const result = await BlockchainService.sendTransaction("returnPartToStock", [
        partId,
        operator,
        workArea,
        note,
      ]);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Return part error:", error);
      res.status(500).json({ error: "Failed to return part", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/parts/serial/{serialNumber}:
 *   get:
 *     summary: Obtener pieza por número de serie
 *     tags: [Parts]
 *     parameters:
 *       - in: path
 *         name: serialNumber
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Información de la pieza
 */
router.get("/serial/:serialNumber", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const part = await BlockchainService.callView("getPartBySerial", [req.params.serialNumber]);
    res.json({
      id: part.id.toString(),
      serialNumber: part.serialNumber,
      partNumber: part.partNumber,
      status: ["IN_STOCK", "INSTALLED", "REMOVED_TEMP", "REMOVED_PERM"][part.status],
      currentAircraftId: part.currentAircraftId.toString(),
    });
  } catch (error) {
    console.error("Get part by serial error:", error);
    res.status(500).json({ error: "Failed to get part", details: error.message });
  }
});

/**
 * @swagger
 * /api/parts/{id}/movements:
 *   get:
 *     summary: Obtener historial de movimientos de una pieza
 *     tags: [Parts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Lista de movimientos
 */
router.get("/:id/movements", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const count = await BlockchainService.callView("getPartMovementCount", [req.params.id]);
    const movements = [];

    for (let i = 0; i < count; i++) {
      const movement = await BlockchainService.callView("getPartMovementByIndex", [
        req.params.id,
        i,
      ]);
      movements.push({
        partId: movement.partId.toString(),
        aircraftId: movement.aircraftId.toString(),
        movementType: ["REGISTERED", "INSTALLED", "REMOVED_TEMP", "REMOVED_PERM", "RETURNED_TO_STOCK"][movement.movementType],
        timestamp: new Date(Number(movement.timestamp) * 1000).toISOString(),
        operator: movement.operator,
        workArea: movement.workArea,
        note: movement.note,
      });
    }

    res.json({ movements });
  } catch (error) {
    console.error("Get part movements error:", error);
    res.status(500).json({ error: "Failed to get movements", details: error.message });
  }
});

/**
 * @swagger
 * /api/parts/{id}:
 *   get:
 *     summary: Obtener información de una pieza
 *     tags: [Parts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Información de la pieza
 */
router.get("/:id", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const part = await BlockchainService.callView("getPart", [req.params.id]);
    res.json({
      id: part.id.toString(),
      serialNumber: part.serialNumber,
      partNumber: part.partNumber,
      status: ["IN_STOCK", "INSTALLED", "REMOVED_TEMP", "REMOVED_PERM"][part.status],
      currentAircraftId: part.currentAircraftId.toString(),
    });
  } catch (error) {
    console.error("Get part error:", error);
    res.status(500).json({ error: "Failed to get part", details: error.message });
  }
});

module.exports = router;
