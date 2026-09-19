const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AircraftInventoryRegistry", function () {
  let contract;
  let owner;
  let addr1;
  let addr2;
  const trustedForwarder = "0x9a49A9e7b5b07CDd6218624687D3C9FD30e853Bd";

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    const AircraftInventoryRegistry = await ethers.getContractFactory("AircraftInventoryRegistry");
    contract = await AircraftInventoryRegistry.deploy(trustedForwarder);
    await contract.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should start with zero aircraft count", async function () {
      expect(await contract.aircraftCount()).to.equal(0);
    });

    it("Should start with zero part count", async function () {
      expect(await contract.partCount()).to.equal(0);
    });
  });

  describe("Aircraft Registration", function () {
    it("Should register a new aircraft", async function () {
      const tx = await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      await tx.wait();

      const aircraft = await contract.getAircraft(1);
      expect(aircraft.id).to.equal(1);
      expect(aircraft.model).to.equal("B737");
      expect(aircraft.aircraft).to.equal("N12345");
      expect(aircraft.dn).to.equal("DN-001");
      expect(aircraft.customer).to.equal("Acme");
      expect(aircraft.active).to.be.true;
      expect(aircraft.exists).to.be.true;
    });

    it("Should emit AircraftRegistered event", async function () {
      await expect(contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar"))
        .to.emit(contract, "AircraftRegistered")
        .withArgs(1, "B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
    });

    it("Should increment aircraft count", async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      expect(await contract.aircraftCount()).to.equal(1);

      await contract.registerAircraft("A320", "N67890", "DN-002", "Acme", "Admin", "Hangar");
      expect(await contract.aircraftCount()).to.equal(2);
    });

    it("Should not allow duplicate tail numbers", async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      await expect(
        contract.registerAircraft("B737", "N12345", "DN-002", "Acme", "Admin", "Hangar")
      ).to.be.revertedWith("Aircraft already registered");
    });

    it("Should get aircraft by tail number", async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      const aircraft = await contract.getAircraftByTail("N12345");
      expect(aircraft.aircraft).to.equal("N12345");
    });
  });

  describe("Part Registration", function () {
    it("Should register a new part", async function () {
      const tx = await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
      await tx.wait();

      const part = await contract.getPart(1);
      expect(part.id).to.equal(1);
      expect(part.serialNumber).to.equal("SN-001");
      expect(part.partNumber).to.equal("PN-001");
      expect(part.status).to.equal(0); // IN_STOCK
      expect(part.currentAircraftId).to.equal(0);
      expect(part.exists).to.be.true;
    });

    it("Should emit PartRegistered event", async function () {
      await expect(contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part"))
        .to.emit(contract, "PartRegistered")
        .withArgs(1, "SN-001", "PN-001", "Admin", "Workshop");
    });

    it("Should create a REGISTERED movement", async function () {
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
      const count = await contract.getPartMovementCount(1);
      expect(count).to.equal(1);

      const movement = await contract.getPartMovementByIndex(1, 0);
      expect(movement.movementType).to.equal(0); // REGISTERED
    });

    it("Should not allow duplicate serial numbers", async function () {
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
      await expect(
        contract.registerPart("SN-001", "PN-002", "Admin", "Workshop", "Another part")
      ).to.be.revertedWith("Part already registered");
    });
  });

  describe("Part Installation", function () {
    beforeEach(async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
    });

    it("Should install a part on an aircraft", async function () {
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");

      const part = await contract.getPart(1);
      expect(part.status).to.equal(1); // INSTALLED
      expect(part.currentAircraftId).to.equal(1);
    });

    it("Should emit PartInstalled event", async function () {
      await expect(contract.installPart(1, 1, "Admin", "Hangar", "Installed"))
        .to.emit(contract, "PartInstalled")
        .withArgs(1, 1, "Admin", "Hangar", "Installed");
    });

    it("Should create an INSTALLED movement", async function () {
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");
      const count = await contract.getPartMovementCount(1);
      expect(count).to.equal(2); // REGISTERED + INSTALLED

      const movement = await contract.getPartMovementByIndex(1, 1);
      expect(movement.movementType).to.equal(1); // INSTALLED
      expect(movement.aircraftId).to.equal(1);
    });

    it("Should not install if part is already installed", async function () {
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");
      await expect(
        contract.installPart(1, 1, "Admin", "Hangar", "Try again")
      ).to.be.revertedWith("Part is not in stock");
    });

    it("Should not install on non-existent aircraft", async function () {
      await expect(
        contract.installPart(1, 999, "Admin", "Hangar", "Installed")
      ).to.be.revertedWith("Aircraft does not exist");
    });

    it("Should not install non-existent part", async function () {
      await expect(
        contract.installPart(999, 1, "Admin", "Hangar", "Installed")
      ).to.be.revertedWith("Part does not exist");
    });
  });

  describe("Part Removal", function () {
    beforeEach(async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");
    });

    it("Should remove part temporarily", async function () {
      await contract.removePartTemporary(1, "Admin", "Hangar", "Inspection");

      const part = await contract.getPart(1);
      expect(part.status).to.equal(2); // REMOVED_TEMP
      expect(part.currentAircraftId).to.equal(0);
    });

    it("Should emit PartRemovedTemporary event", async function () {
      await expect(contract.removePartTemporary(1, "Admin", "Hangar", "Inspection"))
        .to.emit(contract, "PartRemovedTemporary")
        .withArgs(1, 1, "Admin", "Hangar", "Inspection");
    });

    it("Should remove part permanently", async function () {
      await contract.removePartPermanent(1, "Admin", "Hangar", "Scrapped");

      const part = await contract.getPart(1);
      expect(part.status).to.equal(3); // REMOVED_PERM
      expect(part.currentAircraftId).to.equal(0);
    });

    it("Should emit PartRemovedPermanent event", async function () {
      await expect(contract.removePartPermanent(1, "Admin", "Hangar", "Scrapped"))
        .to.emit(contract, "PartRemovedPermanent")
        .withArgs(1, 1, "Admin", "Hangar", "Scrapped");
    });

    it("Should not allow removing a non-installed part", async function () {
      await contract.removePartTemporary(1, "Admin", "Hangar", "Inspection");
      await expect(
        contract.removePartTemporary(1, "Admin", "Hangar", "Try again")
      ).to.be.revertedWith("Part is not installed");
    });

    it("Should permanently remove a temporarily removed part", async function () {
      await contract.removePartTemporary(1, "Admin", "Hangar", "Inspection");

      await expect(
        contract.removePartPermanent(1, "Admin", "Hangar", "Try again")
      ).to.emit(contract, "PartRemovedPermanent")
        .withArgs(1, 0, "Admin", "Hangar", "Try again");

      const part = await contract.getPart(1);
      expect(part.status).to.equal(3); // REMOVED_PERM
      expect(part.currentAircraftId).to.equal(0);
    });

    it("Should not allow permanent removal of a part in stock", async function () {
      await contract.registerPart("SN-002", "PN-002", "Admin", "Workshop", "Part 2");

      await expect(
        contract.removePartPermanent(2, "Admin", "Hangar", "Try again")
      ).to.be.revertedWith("Part is not installed or temporarily removed");
    });
  });

  describe("Return to Stock", function () {
    beforeEach(async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");
      await contract.removePartTemporary(1, "Admin", "Hangar", "Inspection");
    });

    it("Should return part to stock", async function () {
      await contract.returnPartToStock(1, "Admin", "Workshop", "Returned");

      const part = await contract.getPart(1);
      expect(part.status).to.equal(0); // IN_STOCK
    });

    it("Should emit PartReturnedToStock event", async function () {
      await expect(contract.returnPartToStock(1, "Admin", "Workshop", "Returned"))
        .to.emit(contract, "PartReturnedToStock")
        .withArgs(1, "Admin", "Workshop", "Returned");
    });

    it("Should not return a permanently removed part", async function () {
      await contract.registerPart("SN-002", "PN-002", "Admin", "Workshop", "Part 2");
      await contract.installPart(2, 1, "Admin", "Hangar", "Installed");
      await contract.removePartPermanent(2, "Admin", "Hangar", "Scrapped");

      await expect(
        contract.returnPartToStock(2, "Admin", "Workshop", "Try return")
      ).to.be.revertedWith("Part is not in temporary removal");
    });

    it("Should not return a part that is not removed", async function () {
      // Register a new part that is still in stock
      await contract.registerPart("SN-002", "PN-002", "Admin", "Workshop", "Part 2");
      await expect(
        contract.returnPartToStock(2, "Admin", "Workshop", "Try return")
      ).to.be.revertedWith("Part is not in temporary removal");
    });
  });

  describe("Movement History", function () {
    beforeEach(async function () {
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");
      await contract.removePartTemporary(1, "Admin", "Hangar", "Inspection");
      await contract.returnPartToStock(1, "Admin", "Workshop", "Returned");
    });

    it("Should track all movements", async function () {
      const count = await contract.getPartMovementCount(1);
      expect(count).to.equal(4); // REGISTERED, INSTALLED, REMOVED_TEMP, RETURNED_TO_STOCK
    });

    it("Should have correct movement types in order", async function () {
      const m0 = await contract.getPartMovementByIndex(1, 0);
      expect(m0.movementType).to.equal(0); // REGISTERED

      const m1 = await contract.getPartMovementByIndex(1, 1);
      expect(m1.movementType).to.equal(1); // INSTALLED

      const m2 = await contract.getPartMovementByIndex(1, 2);
      expect(m2.movementType).to.equal(2); // REMOVED_TEMP

      const m3 = await contract.getPartMovementByIndex(1, 3);
      expect(m3.movementType).to.equal(4); // RETURNED_TO_STOCK
    });

    it("Should revert on out of bounds index", async function () {
      await expect(
        contract.getPartMovementByIndex(1, 10)
      ).to.be.revertedWith("Index out of bounds");
    });
  });

  describe("Full Lifecycle", function () {
    it("Should complete full part lifecycle", async function () {
      // Register aircraft
      await contract.registerAircraft("B737", "N12345", "DN-001", "Acme", "Admin", "Hangar");

      // Register part
      await contract.registerPart("SN-001", "PN-001", "Admin", "Workshop", "New part");

      // Install part
      await contract.installPart(1, 1, "Admin", "Hangar", "Installed");

      // Remove temporarily
      await contract.removePartTemporary(1, "Admin", "Hangar", "Inspection");

      // Return to stock
      await contract.returnPartToStock(1, "Admin", "Workshop", "Returned");

      // Install again
      await contract.installPart(1, 1, "Admin", "Hangar", "Reinstalled");

      // Remove permanently
      await contract.removePartPermanent(1, "Admin", "Hangar", "Scrapped");

      // Verify final state
      const part = await contract.getPart(1);
      expect(part.status).to.equal(3); // REMOVED_PERM

      const movements = await contract.getPartMovementCount(1);
      expect(movements).to.equal(6);
    });
  });
});
