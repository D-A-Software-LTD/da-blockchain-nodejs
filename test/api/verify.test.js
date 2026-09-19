jest.mock("../../src/services/blockchain", () => {
  return {
    provider: {
      getTransactionReceipt: jest.fn().mockResolvedValue({
        blockNumber: 12345,
        gasUsed: BigInt(52341),
        status: 1,
        logs: [],
      }),
      getTransaction: jest.fn().mockResolvedValue({
        from: "0xsender",
        to: "0xcontract",
      }),
    },
    contract: {
      interface: {
        parseLog: jest.fn().mockReturnValue({
          name: "AircraftRegistered",
          args: { aircraftId: 1, model: "B737", aircraft: "N12345" },
        }),
      },
    },
    callView: jest.fn().mockImplementation((method, args) => {
      if (method === "getAircraft") {
        return Promise.resolve({
          id: 1n,
          model: "B737",
          aircraft: "N12345",
          dn: "DN-001",
          customer: "Acme",
          active: true,
          exists: true,
        });
      }
      if (method === "getPart") {
        return Promise.resolve({
          id: 1n,
          serialNumber: "SN-001",
          partNumber: "PN-001",
          status: 0,
          currentAircraftId: 0n,
          exists: true,
        });
      }
      if (method === "getPartMovementCount") {
        return Promise.resolve(2n);
      }
      if (method === "getPartMovementByIndex") {
        const movements = [
          {
            partId: 1n,
            aircraftId: 0n,
            movementType: 0n,
            timestamp: BigInt(Math.floor(Date.now() / 1000)),
            operator: "Admin",
            workArea: "Workshop",
            note: "Registered",
          },
          {
            partId: 1n,
            aircraftId: 1n,
            movementType: 1n,
            timestamp: BigInt(Math.floor(Date.now() / 1000)),
            operator: "Admin",
            workArea: "Hangar",
            note: "Installed",
          },
        ];
        return Promise.resolve(movements[args[1]]);
      }
      return Promise.resolve(null);
    }),
    isInitialized: true,
    network: "testnet",
  };
});

const request = require("supertest");
const express = require("express");
const verifyRouter = require("../../src/routes/verify");

const app = express();
app.use(express.json());
app.use("/api/verify", verifyRouter);

describe("Verification API", () => {
  describe("GET /api/verify/tx/:hash", () => {
    it("should verify a valid transaction", async () => {
      const res = await request(app)
        .get("/api/verify/tx/0xabc123")
        .set("x-api-key", process.env.API_KEY);
      expect(res.status).toBe(200);
      expect(res.body.exists).toBe(true);
      expect(res.body.blockNumber).toBe(12345);
      expect(res.body.status).toBe("success");
    });
  });

  describe("POST /api/verify/aircraft", () => {
    it("should verify aircraft with matching data", async () => {
      const res = await request(app)
        .post("/api/verify/aircraft")
        .set("x-api-key", process.env.API_KEY)
        .send({
          aircraftId: 1,
          expectedData: {
            model: "B737",
            aircraft: "N12345",
            dn: "DN-001",
            customer: "Acme",
            active: true,
          },
        });
      expect(res.status).toBe(200);
      expect(res.body.isValid).toBe(true);
      expect(res.body.differences).toHaveLength(0);
    });

    it("should detect differences in aircraft data", async () => {
      const res = await request(app)
        .post("/api/verify/aircraft")
        .set("x-api-key", process.env.API_KEY)
        .send({
          aircraftId: 1,
          expectedData: {
            model: "A320",
            aircraft: "N12345",
            dn: "DN-001",
            customer: "Acme",
            active: true,
          },
        });
      expect(res.status).toBe(200);
      expect(res.body.isValid).toBe(false);
      expect(res.body.differences.length).toBeGreaterThan(0);
    });

    it("should return 400 with missing aircraftId", async () => {
      const res = await request(app)
        .post("/api/verify/aircraft")
        .set("x-api-key", process.env.API_KEY)
        .send({
          expectedData: { model: "B737" },
        });
      expect(res.status).toBe(400);
    });

    it("should return 400 with missing expectedData", async () => {
      const res = await request(app)
        .post("/api/verify/aircraft")
        .set("x-api-key", process.env.API_KEY)
        .send({
          aircraftId: 1,
        });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/verify/part", () => {
    it("should verify part with matching data", async () => {
      const res = await request(app)
        .post("/api/verify/part")
        .set("x-api-key", process.env.API_KEY)
        .send({
          partId: 1,
          expectedData: {
            serialNumber: "SN-001",
            partNumber: "PN-001",
            status: "IN_STOCK",
            currentAircraftId: 0,
          },
        });
      expect(res.status).toBe(200);
      expect(res.body.isValid).toBe(true);
      expect(res.body.differences).toHaveLength(0);
    });

    it("should detect differences in part data", async () => {
      const res = await request(app)
        .post("/api/verify/part")
        .set("x-api-key", process.env.API_KEY)
        .send({
          partId: 1,
          expectedData: {
            serialNumber: "SN-001",
            partNumber: "PN-999",
            status: "INSTALLED",
            currentAircraftId: 1,
          },
        });
      expect(res.status).toBe(200);
      expect(res.body.isValid).toBe(false);
      expect(res.body.differences.length).toBeGreaterThan(0);
    });

    it("should return 400 with missing partId", async () => {
      const res = await request(app)
        .post("/api/verify/part")
        .set("x-api-key", process.env.API_KEY)
        .send({
          expectedData: { serialNumber: "SN-001" },
        });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/verify/movements", () => {
    it("should verify movements with matching data", async () => {
      const res = await request(app)
        .post("/api/verify/movements")
        .set("x-api-key", process.env.API_KEY)
        .send({
          partId: 1,
          expectedMovements: [
            { movementType: "REGISTERED", operator: "Admin", workArea: "Workshop" },
            { movementType: "INSTALLED", operator: "Admin", workArea: "Hangar" },
          ],
        });
      expect(res.status).toBe(200);
      expect(res.body.isValid).toBe(true);
      expect(res.body.totalBlockchainMovements).toBe(2);
      expect(res.body.totalExpectedMovements).toBe(2);
    });

    it("should detect count mismatch", async () => {
      const res = await request(app)
        .post("/api/verify/movements")
        .set("x-api-key", process.env.API_KEY)
        .send({
          partId: 1,
          expectedMovements: [
            { movementType: "REGISTERED", operator: "Admin", workArea: "Workshop" },
          ],
        });
      expect(res.status).toBe(200);
      expect(res.body.isValid).toBe(false);
      expect(res.body.differences.length).toBeGreaterThan(0);
    });

    it("should return 400 with missing partId", async () => {
      const res = await request(app)
        .post("/api/verify/movements")
        .set("x-api-key", process.env.API_KEY)
        .send({
          expectedMovements: [],
        });
      expect(res.status).toBe(400);
    });

    it("should return 400 with non-array expectedMovements", async () => {
      const res = await request(app)
        .post("/api/verify/movements")
        .set("x-api-key", process.env.API_KEY)
        .send({
          partId: 1,
          expectedMovements: "not an array",
        });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/verify/batch", () => {
    it("should verify multiple entities", async () => {
      const res = await request(app)
        .post("/api/verify/batch")
        .set("x-api-key", process.env.API_KEY)
        .send({
          aircrafts: [
            {
              id: 1,
              data: { model: "B737", aircraft: "N12345", dn: "DN-001", customer: "Acme", active: true },
            },
          ],
          parts: [
            {
              id: 1,
              data: { serialNumber: "SN-001", partNumber: "PN-001", status: "IN_STOCK", currentAircraftId: 0 },
            },
          ],
        });
      expect(res.status).toBe(200);
      expect(res.body.summary.total).toBe(2);
      expect(res.body.summary.valid).toBe(2);
      expect(res.body.summary.invalid).toBe(0);
    });

    it("should handle empty batch", async () => {
      const res = await request(app)
        .post("/api/verify/batch")
        .set("x-api-key", process.env.API_KEY)
        .send({});
      expect(res.status).toBe(200);
      expect(res.body.summary.total).toBe(0);
    });
  });
});
