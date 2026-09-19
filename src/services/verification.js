const { ethers } = require("ethers");
const BlockchainService = require("./blockchain");

class VerificationService {
  constructor() {
    this.statusMap = {
      0: "IN_STOCK",
      1: "INSTALLED",
      2: "REMOVED_TEMP",
      3: "REMOVED_PERM",
    };

    this.movementTypeMap = {
      0: "REGISTERED",
      1: "INSTALLED",
      2: "REMOVED_TEMP",
      3: "REMOVED_PERM",
      4: "RETURNED_TO_STOCK",
    };
  }

  async verifyTransaction(txHash) {
    try {
      const receipt = await BlockchainService.provider.getTransactionReceipt(txHash);

      if (!receipt) {
        return {
          exists: false,
          txHash,
          error: "Transaction not found",
        };
      }

      const tx = await BlockchainService.provider.getTransaction(txHash);

      const events = receipt.logs.map((log) => {
        try {
          const parsed = BlockchainService.contract.interface.parseLog({
            topics: log.topics,
            data: log.data,
          });
          return {
            name: parsed.name,
            args: this.serializeValue(parsed.args),
          };
        } catch {
          return {
            topics: log.topics,
            data: log.data,
          };
        }
      });

      return {
        exists: true,
        txHash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: receipt.status === 1 ? "success" : "failed",
        from: tx?.from || null,
        to: tx?.to || null,
        timestamp: null,
        events,
      };
    } catch (error) {
      return {
        exists: false,
        txHash,
        error: error.message,
      };
    }
  }

  normalizeAircraftData(data) {
    return {
      model: data.model || "",
      aircraft: data.aircraft || "",
      dn: data.dn || "",
      customer: data.customer || "",
      active: data.active !== undefined ? data.active : true,
    };
  }

  normalizePartData(data) {
    const statusValue = typeof data.status === "string" 
      ? this.statusToNumber(data.status) 
      : (data.status || 0);

    return {
      serialNumber: data.serialNumber || "",
      partNumber: data.partNumber || "",
      status: statusValue,
      currentAircraftId: typeof data.currentAircraftId === "string" 
        ? parseInt(data.currentAircraftId) || 0 
        : (data.currentAircraftId || 0),
    };
  }

  statusToNumber(status) {
    const map = {
      IN_STOCK: 0,
      INSTALLED: 1,
      REMOVED_TEMP: 2,
      REMOVED_PERM: 3,
    };
    return map[status] !== undefined ? map[status] : 0;
  }

  async verifyAircraft(aircraftId, expectedData) {
    try {
      const blockchainAircraft = await BlockchainService.callView("getAircraft", [aircraftId]);

      const blockchainNormalized = this.normalizeAircraftData({
        model: blockchainAircraft.model,
        aircraft: blockchainAircraft.aircraft,
        dn: blockchainAircraft.dn,
        customer: blockchainAircraft.customer,
        active: blockchainAircraft.active,
      });

      const expectedNormalized = this.normalizeAircraftData(expectedData);

      const differences = this.compareObjects(expectedNormalized, blockchainNormalized);

      return {
        isValid: differences.length === 0,
        aircraftId,
        blockchainData: {
          id: blockchainAircraft.id.toString(),
          model: blockchainAircraft.model,
          aircraft: blockchainAircraft.aircraft,
          dn: blockchainAircraft.dn,
          customer: blockchainAircraft.customer,
          active: blockchainAircraft.active,
        },
        differences,
      };
    } catch (error) {
      return {
        isValid: false,
        aircraftId,
        error: error.message,
        differences: [{ field: "all", expected: expectedData, actual: null, error: error.message }],
      };
    }
  }

  async verifyPart(partId, expectedData) {
    try {
      const blockchainPart = await BlockchainService.callView("getPart", [partId]);

      const blockchainNormalized = this.normalizePartData({
        serialNumber: blockchainPart.serialNumber,
        partNumber: blockchainPart.partNumber,
        status: blockchainPart.status,
        currentAircraftId: blockchainPart.currentAircraftId,
      });

      const expectedNormalized = this.normalizePartData(expectedData);

      const differences = this.compareObjects(expectedNormalized, blockchainNormalized);

      return {
        isValid: differences.length === 0,
        partId,
        blockchainData: {
          id: blockchainPart.id.toString(),
          serialNumber: blockchainPart.serialNumber,
          partNumber: blockchainPart.partNumber,
          status: this.statusMap[blockchainPart.status] || "UNKNOWN",
          currentAircraftId: blockchainPart.currentAircraftId.toString(),
        },
        differences,
      };
    } catch (error) {
      return {
        isValid: false,
        partId,
        error: error.message,
        differences: [{ field: "all", expected: expectedData, actual: null, error: error.message }],
      };
    }
  }

  async verifyMovements(partId, expectedMovements) {
    try {
      const count = await BlockchainService.callView("getPartMovementCount", [partId]);
      const blockchainMovements = [];

      for (let i = 0; i < count; i++) {
        const movement = await BlockchainService.callView("getPartMovementByIndex", [partId, i]);
        blockchainMovements.push({
          partId: movement.partId.toString(),
          aircraftId: movement.aircraftId.toString(),
          movementType: this.movementTypeMap[movement.movementType] || "UNKNOWN",
          timestamp: new Date(Number(movement.timestamp) * 1000).toISOString(),
          operator: movement.operator,
          workArea: movement.workArea,
          note: movement.note,
        });
      }

      const differences = [];
      const totalBlockchainMovements = blockchainMovements.length;
      const totalExpectedMovements = expectedMovements.length;

      if (totalBlockchainMovements !== totalExpectedMovements) {
        differences.push({
          field: "movementsCount",
          expected: totalExpectedMovements,
          actual: totalBlockchainMovements,
        });
      }

      const minCount = Math.min(totalBlockchainMovements, totalExpectedMovements);
      for (let i = 0; i < minCount; i++) {
        const expected = expectedMovements[i];
        const actual = blockchainMovements[i];

        if (expected.movementType && expected.movementType !== actual.movementType) {
          differences.push({
            field: `movements[${i}].movementType`,
            expected: expected.movementType,
            actual: actual.movementType,
          });
        }

        if (expected.operator && expected.operator !== actual.operator) {
          differences.push({
            field: `movements[${i}].operator`,
            expected: expected.operator,
            actual: actual.operator,
          });
        }

        if (expected.workArea && expected.workArea !== actual.workArea) {
          differences.push({
            field: `movements[${i}].workArea`,
            expected: expected.workArea,
            actual: actual.workArea,
          });
        }
      }

      return {
        isValid: differences.length === 0,
        partId,
        totalBlockchainMovements,
        totalExpectedMovements,
        blockchainMovements,
        differences,
      };
    } catch (error) {
      return {
        isValid: false,
        partId,
        error: error.message,
        differences: [{ field: "all", error: error.message }],
      };
    }
  }

  async verifyBatch(data) {
    const results = [];
    const aircrafts = data.aircrafts || [];
    const parts = data.parts || [];

    for (const aircraft of aircrafts) {
      const result = await this.verifyAircraft(aircraft.id, aircraft.data);
      results.push({ type: "aircraft", id: aircraft.id, ...result });
    }

    for (const part of parts) {
      const result = await this.verifyPart(part.id, part.data);
      results.push({ type: "part", id: part.id, ...result });
    }

    const total = results.length;
    const valid = results.filter((r) => r.isValid).length;
    const invalid = total - valid;

    return {
      summary: { total, valid, invalid },
      results,
    };
  }

  compareObjects(expected, actual) {
    const differences = [];

    for (const key of Object.keys(expected)) {
      const expectedValue = expected[key];
      const actualValue = actual[key];

      if (expectedValue !== actualValue) {
        differences.push({
          field: key,
          expected: expectedValue,
          actual: actualValue,
        });
      }
    }

    return differences;
  }

  serializeValue(value) {
    if (typeof value === "bigint") {
      return value.toString();
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.serializeValue(item));
    }

    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => !/^\\d+$/.test(key))
          .map(([key, item]) => [key, this.serializeValue(item)])
      );
    }

    return value;
  }
}

module.exports = new VerificationService();
