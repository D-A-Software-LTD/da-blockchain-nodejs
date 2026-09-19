jest.mock("../../src/services/blockchain", () => {
  const mockService = {
    sendTransaction: jest.fn().mockResolvedValue({
      hash: "0xmockhash",
      gasUsed: "50000",
      blockNumber: 100,
    }),
    callView: jest.fn().mockImplementation((method, args) => {
      if (method === "getAircraft" || method === "getAircraftByTail") {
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
      if (method === "getPart" || method === "getPartBySerial") {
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
        return Promise.resolve({
          partId: 1n,
          aircraftId: 0n,
          movementType: BigInt(args[1]),
          timestamp: BigInt(Math.floor(Date.now() / 1000)),
          operator: "Admin",
          workArea: "Workshop",
          note: "Test",
        });
      }
      return Promise.resolve(null);
    }),
    compileContract: jest.fn().mockResolvedValue({
      success: true,
      message: "Contracts compiled successfully",
    }),
    deployContract: jest.fn().mockResolvedValue({
      network: "testnet",
      contractName: "AircraftInventoryRegistry",
      contractAddress: "0xmockaddress",
      deployer: "0xmockdeployer",
      deployedAt: new Date().toISOString(),
    }),
    isInitialized: true,
    network: "testnet",
  };
  return mockService;
});

const request = require("supertest");
const express = require("express");
const contractsRouter = require("../../src/routes/contracts");
const aircraftRouter = require("../../src/routes/aircraft");
const partsRouter = require("../../src/routes/parts");
const BlockchainService = require("../../src/services/blockchain");

const app = express();
app.use(express.json());
app.use("/api/contracts", contractsRouter);
app.use("/api/aircraft", aircraftRouter);
app.use("/api/parts", partsRouter);

describe("API Routes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("API key authentication", () => {
    it("should reject requests without an API key", async () => {
      const res = await request(app).get("/api/contracts/status");

      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Invalid API key");
    });

    it("should reject an invalid API key", async () => {
      const res = await request(app)
        .get("/api/contracts/status")
        .set("x-api-key", "another-key");

      expect(res.status).toBe(401);
    });
  });

  describe("GET /health", () => {
    it("should return health status", async () => {
      const healthApp = express();
      healthApp.get("/health", (req, res) => {
        res.json({ status: "ok", timestamp: new Date().toISOString() });
      });

      const res = await request(healthApp).get("/health");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("ok");
    });
  });

  describe("Contracts API", () => {
    describe("POST /api/contracts/compile", () => {
      it("should compile contracts successfully", async () => {
        const res = await request(app)
          .post("/api/contracts/compile")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe("POST /api/contracts/deploy", () => {
      it("should deploy contract successfully", async () => {
        const res = await request(app)
          .post("/api/contracts/deploy")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.contractAddress).toBeDefined();
      });
    });

    describe("GET /api/contracts/status", () => {
      it("should return contract status", async () => {
        const res = await request(app)
          .get("/api/contracts/status")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.initialized).toBe(true);
        expect(res.body.network).toBe("testnet");
      });
    });
  });

  describe("Aircraft API", () => {
    describe("POST /api/aircraft/register", () => {
      it("should register aircraft with valid data", async () => {
        BlockchainService.sendTransaction.mockResolvedValueOnce({
          hash: "0xabc123",
          gasUsed: "52341",
          blockNumber: 12345,
        });

        const res = await request(app)
          .post("/api/aircraft/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            model: "B737",
            aircraft: "N12345",
            dn: "DN-001",
            customer: "Acme",
            operator: "Admin",
            workArea: "Hangar",
          });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.hash).toBe("0xabc123");
      });

      it("should return 400 with missing fields", async () => {
        const res = await request(app)
          .post("/api/aircraft/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            model: "B737",
          });
        expect(res.status).toBe(400);
        expect(res.body.errors).toBeDefined();
      });

      it("should return 400 with empty model", async () => {
        const res = await request(app)
          .post("/api/aircraft/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            model: "",
            aircraft: "N12345",
            dn: "DN-001",
            customer: "Acme",
            operator: "Admin",
            workArea: "Hangar",
          });
        expect(res.status).toBe(400);
      });

      it("should register aircraft without operator or work area", async () => {
        const res = await request(app)
          .post("/api/aircraft/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            model: "B737",
            aircraft: "N12345",
            dn: "DN-001",
            customer: "Acme",
          });
        expect(res.status).toBe(200);
        expect(BlockchainService.sendTransaction).toHaveBeenCalledWith("registerAircraft", [
          "B737",
          "N12345",
          "DN-001",
          "Acme",
          "",
          "",
        ]);
      });
    });

    describe("GET /api/aircraft/:id", () => {
      it("should get aircraft by id", async () => {
        const res = await request(app)
          .get("/api/aircraft/1")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.id).toBe("1");
        expect(res.body.model).toBe("B737");
        expect(res.body.aircraft).toBe("N12345");
      });
    });

    describe("GET /api/aircraft/tail/:tail", () => {
      it("should get aircraft by tail number", async () => {
        const res = await request(app)
          .get("/api/aircraft/tail/N12345")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.aircraft).toBe("N12345");
      });
    });
  });

  describe("Parts API", () => {
    describe("POST /api/parts/register", () => {
      it("should register part with valid data", async () => {
        BlockchainService.sendTransaction.mockResolvedValueOnce({
          hash: "0xdef456",
          gasUsed: "61234",
          blockNumber: 12346,
        });

        const res = await request(app)
          .post("/api/parts/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            serialNumber: "SN-001",
            partNumber: "PN-001",
            operator: "Admin",
            workArea: "Workshop",
            note: "New part",
          });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it("should return 400 with missing fields", async () => {
        const res = await request(app)
          .post("/api/parts/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            serialNumber: "SN-001",
          });
        expect(res.status).toBe(400);
      });

      it("should register part without operator or work area", async () => {
        const res = await request(app)
          .post("/api/parts/register")
          .set("x-api-key", process.env.API_KEY)
          .send({
            serialNumber: "SN-001",
            partNumber: "PN-001",
            note: "Initial registration",
          });
        expect(res.status).toBe(200);
        expect(BlockchainService.sendTransaction).toHaveBeenCalledWith("registerPart", [
          "SN-001",
          "PN-001",
          "",
          "",
          "Initial registration",
        ]);
      });
    });

    describe("POST /api/parts/install", () => {
      it("should install part with valid data", async () => {
        BlockchainService.sendTransaction.mockResolvedValueOnce({
          hash: "0xghi789",
          gasUsed: "45678",
          blockNumber: 12347,
        });

        const res = await request(app)
          .post("/api/parts/install")
          .set("x-api-key", process.env.API_KEY)
          .send({
            partId: 1,
            aircraftId: 1,
            operator: "Admin",
            workArea: "Hangar",
            note: "Installed",
          });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });

      it("should return 400 with invalid partId", async () => {
        const res = await request(app)
          .post("/api/parts/install")
          .set("x-api-key", process.env.API_KEY)
          .send({
            partId: "abc",
            aircraftId: 1,
            operator: "Admin",
            workArea: "Hangar",
            note: "Installed",
          });
        expect(res.status).toBe(400);
      });
    });

    describe("POST /api/parts/remove/temporary", () => {
      it("should remove part temporarily", async () => {
        BlockchainService.sendTransaction.mockResolvedValueOnce({
          hash: "0xjkl012",
          gasUsed: "40000",
          blockNumber: 12348,
        });

        const res = await request(app)
          .post("/api/parts/remove/temporary")
          .set("x-api-key", process.env.API_KEY)
          .send({
            partId: 1,
            operator: "Admin",
            workArea: "Hangar",
            note: "Inspection",
          });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe("POST /api/parts/remove/permanent", () => {
      it("should remove part permanently", async () => {
        BlockchainService.sendTransaction.mockResolvedValueOnce({
          hash: "0xmno345",
          gasUsed: "40000",
          blockNumber: 12349,
        });

        const res = await request(app)
          .post("/api/parts/remove/permanent")
          .set("x-api-key", process.env.API_KEY)
          .send({
            partId: 1,
            operator: "Admin",
            workArea: "Hangar",
            note: "Scrapped",
          });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe("POST /api/parts/return", () => {
      it("should return part to stock", async () => {
        BlockchainService.sendTransaction.mockResolvedValueOnce({
          hash: "0xpqr678",
          gasUsed: "40000",
          blockNumber: 12350,
        });

        const res = await request(app)
          .post("/api/parts/return")
          .set("x-api-key", process.env.API_KEY)
          .send({
            partId: 1,
            operator: "Admin",
            workArea: "Workshop",
            note: "Returned",
          });
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      });
    });

    describe("GET /api/parts/:id", () => {
      it("should get part by id", async () => {
        const res = await request(app)
          .get("/api/parts/1")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.id).toBe("1");
        expect(res.body.serialNumber).toBe("SN-001");
        expect(res.body.status).toBe("IN_STOCK");
      });
    });

    describe("GET /api/parts/serial/:serialNumber", () => {
      it("should get part by serial number", async () => {
        const res = await request(app)
          .get("/api/parts/serial/SN-001")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.serialNumber).toBe("SN-001");
      });
    });

    describe("GET /api/parts/:id/movements", () => {
      it("should get part movements", async () => {
        const res = await request(app)
          .get("/api/parts/1/movements")
          .set("x-api-key", process.env.API_KEY);
        expect(res.status).toBe(200);
        expect(res.body.movements).toBeDefined();
        expect(res.body.movements.length).toBe(2);
      });
    });
  });
});
