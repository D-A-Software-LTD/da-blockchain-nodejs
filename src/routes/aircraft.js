const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");
const BlockchainService = require("../services/blockchain");
const { API_KEY_ENV, requireApiKey } = require("../middleware/auth");

/**
 * @swagger
 * /api/aircraft/register:
 *   post:
 *     summary: Registrar una aeronave
 *     tags: [Aircraft]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - model
 *               - aircraft
 *               - dn
 *               - customer
 *             properties:
 *               model:
 *                 type: string
 *               aircraft:
 *                 type: string
 *               dn:
 *                 type: string
 *               customer:
 *                 type: string
 *               operator:
 *                 type: string
 *               workArea:
 *                 type: string
 *     responses:
 *       200:
 *         description: Aeronave registrada exitosamente
 *       400:
 *         description: Datos inválidos
 */
router.post(
  "/register",
  requireApiKey(API_KEY_ENV.GENERAL),
  [
    body("model").notEmpty().withMessage("Model is required"),
    body("aircraft").notEmpty().withMessage("Aircraft tail number is required"),
    body("dn").notEmpty().withMessage("DN is required"),
    body("customer").notEmpty().withMessage("Customer is required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { model, aircraft, dn, customer, operator = "", workArea = "" } = req.body;
      const result = await BlockchainService.sendTransaction("registerAircraft", [
        model,
        aircraft,
        dn,
        customer,
        operator,
        workArea,
      ]);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Register aircraft error:", error);
      res.status(500).json({ error: "Failed to register aircraft", details: error.message });
    }
  }
);

/**
 * @swagger
 * /api/aircraft/tail/{tail}:
 *   get:
 *     summary: Obtener aeronave por matrícula
 *     tags: [Aircraft]
 *     parameters:
 *       - in: path
 *         name: tail
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Información de la aeronave
 */
router.get("/tail/:tail", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const aircraft = await BlockchainService.callView("getAircraftByTail", [req.params.tail]);
    res.json({
      id: aircraft.id.toString(),
      model: aircraft.model,
      aircraft: aircraft.aircraft,
      dn: aircraft.dn,
      customer: aircraft.customer,
      active: aircraft.active,
    });
  } catch (error) {
    console.error("Get aircraft by tail error:", error);
    res.status(500).json({ error: "Failed to get aircraft", details: error.message });
  }
});

/**
 * @swagger
 * /api/aircraft/{id}:
 *   get:
 *     summary: Obtener información de una aeronave
 *     tags: [Aircraft]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Información de la aeronave
 */
router.get("/:id", requireApiKey(API_KEY_ENV.GENERAL), async (req, res) => {
  try {
    const aircraft = await BlockchainService.callView("getAircraft", [req.params.id]);
    res.json({
      id: aircraft.id.toString(),
      model: aircraft.model,
      aircraft: aircraft.aircraft,
      dn: aircraft.dn,
      customer: aircraft.customer,
      active: aircraft.active,
    });
  } catch (error) {
    console.error("Get aircraft error:", error);
    res.status(500).json({ error: "Failed to get aircraft", details: error.message });
  }
});

module.exports = router;
