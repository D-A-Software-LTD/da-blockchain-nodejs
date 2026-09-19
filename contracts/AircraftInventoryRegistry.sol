// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.28;

import "./BaseRelayRecipient.sol";

contract AircraftInventoryRegistry is BaseRelayRecipient {

    enum PartStatus { IN_STOCK, INSTALLED, REMOVED_TEMP, REMOVED_PERM }
    enum MovementType { REGISTERED, INSTALLED, REMOVED_TEMP, REMOVED_PERM, RETURNED_TO_STOCK }

    struct Aircraft {
        uint256 id;
        string model;
        string aircraft;
        string dn;
        string customer;
        bool active;
        bool exists;
    }

    struct Part {
        uint256 id;
        string serialNumber;
        string partNumber;
        PartStatus status;
        uint256 currentAircraftId;
        bool exists;
    }

    struct Movement {
        uint256 partId;
        uint256 aircraftId;
        MovementType movementType;
        uint256 timestamp;
        string operator;
        string workArea;
        string note;
    }

    uint256 public aircraftCount;
    uint256 public partCount;

    mapping(uint256 => Aircraft) public aircrafts;
    mapping(uint256 => Part) public parts;
    mapping(uint256 => Movement[]) public partMovements;

    mapping(string => bool) public aircraftExistsByTail;
    mapping(string => bool) public partExistsBySerial;

    event AircraftRegistered(uint256 indexed aircraftId, string model, string aircraft, string dn, string customer, string operator, string workArea);
    event PartRegistered(uint256 indexed partId, string serialNumber, string partNumber, string operator, string workArea);
    event PartInstalled(uint256 indexed partId, uint256 indexed aircraftId, string operator, string workArea, string note);
    event PartRemovedTemporary(uint256 indexed partId, uint256 indexed aircraftId, string operator, string workArea, string note);
    event PartRemovedPermanent(uint256 indexed partId, uint256 indexed aircraftId, string operator, string workArea, string note);
    event PartReturnedToStock(uint256 indexed partId, string operator, string workArea, string note);

    constructor(address _trustedForwarder) BaseRelayRecipient(_trustedForwarder) {
    }

    function registerAircraft(
        string memory _model,
        string memory _aircraft,
        string memory _dn,
        string memory _customer,
        string memory _operator,
        string memory _workArea
    ) public returns (uint256) {
        require(!aircraftExistsByTail[_aircraft], "Aircraft already registered");

        aircraftCount++;
        aircrafts[aircraftCount] = Aircraft(aircraftCount, _model, _aircraft, _dn, _customer, true, true);
        aircraftExistsByTail[_aircraft] = true;

        emit AircraftRegistered(aircraftCount, _model, _aircraft, _dn, _customer, _operator, _workArea);
        return aircraftCount;
    }

    function registerPart(
        string memory _serialNumber,
        string memory _partNumber,
        string memory _operator,
        string memory _workArea,
        string memory _note
    ) public returns (uint256) {
        require(!partExistsBySerial[_serialNumber], "Part already registered");

        partCount++;
        parts[partCount] = Part(partCount, _serialNumber, _partNumber, PartStatus.IN_STOCK, 0, true);
        partExistsBySerial[_serialNumber] = true;

        partMovements[partCount].push(Movement(
            partCount, 0, MovementType.REGISTERED, block.timestamp, _operator, _workArea, _note
        ));

        emit PartRegistered(partCount, _serialNumber, _partNumber, _operator, _workArea);
        return partCount;
    }

    function installPart(
        uint256 _partId,
        uint256 _aircraftId,
        string memory _operator,
        string memory _workArea,
        string memory _note
    ) public {
        require(parts[_partId].exists, "Part does not exist");
        require(aircrafts[_aircraftId].exists, "Aircraft does not exist");
        require(aircrafts[_aircraftId].active, "Aircraft is not active");
        require(parts[_partId].status == PartStatus.IN_STOCK, "Part is not in stock");
        require(parts[_partId].currentAircraftId == 0, "Part already assigned");

        parts[_partId].status = PartStatus.INSTALLED;
        parts[_partId].currentAircraftId = _aircraftId;

        partMovements[_partId].push(Movement(
            _partId, _aircraftId, MovementType.INSTALLED, block.timestamp, _operator, _workArea, _note
        ));

        emit PartInstalled(_partId, _aircraftId, _operator, _workArea, _note);
    }

    function removePartTemporary(
        uint256 _partId,
        string memory _operator,
        string memory _workArea,
        string memory _note
    ) public {
        require(parts[_partId].exists, "Part does not exist");
        require(parts[_partId].status == PartStatus.INSTALLED, "Part is not installed");

        uint256 aircraftId = parts[_partId].currentAircraftId;
        parts[_partId].status = PartStatus.REMOVED_TEMP;
        parts[_partId].currentAircraftId = 0;

        partMovements[_partId].push(Movement(
            _partId, aircraftId, MovementType.REMOVED_TEMP, block.timestamp, _operator, _workArea, _note
        ));

        emit PartRemovedTemporary(_partId, aircraftId, _operator, _workArea, _note);
    }

    function removePartPermanent(
        uint256 _partId,
        string memory _operator,
        string memory _workArea,
        string memory _note
    ) public {
        require(parts[_partId].exists, "Part does not exist");
        require(
            parts[_partId].status == PartStatus.INSTALLED ||
            parts[_partId].status == PartStatus.REMOVED_TEMP,
            "Part is not installed or temporarily removed"
        );

        uint256 aircraftId = parts[_partId].currentAircraftId;
        parts[_partId].status = PartStatus.REMOVED_PERM;
        parts[_partId].currentAircraftId = 0;

        partMovements[_partId].push(Movement(
            _partId, aircraftId, MovementType.REMOVED_PERM, block.timestamp, _operator, _workArea, _note
        ));

        emit PartRemovedPermanent(_partId, aircraftId, _operator, _workArea, _note);
    }

    function returnPartToStock(
        uint256 _partId,
        string memory _operator,
        string memory _workArea,
        string memory _note
    ) public {
        require(parts[_partId].exists, "Part does not exist");
        require(parts[_partId].status == PartStatus.REMOVED_TEMP, "Part is not in temporary removal");
        require(parts[_partId].currentAircraftId == 0, "Part still assigned");

        parts[_partId].status = PartStatus.IN_STOCK;

        partMovements[_partId].push(Movement(
            _partId, 0, MovementType.RETURNED_TO_STOCK, block.timestamp, _operator, _workArea, _note
        ));

        emit PartReturnedToStock(_partId, _operator, _workArea, _note);
    }

    function getPart(uint256 _partId) public view returns (Part memory) {
        require(parts[_partId].exists, "Part does not exist");
        return parts[_partId];
    }

    function getAircraft(uint256 _aircraftId) public view returns (Aircraft memory) {
        require(aircrafts[_aircraftId].exists, "Aircraft does not exist");
        return aircrafts[_aircraftId];
    }

    function getPartMovementCount(uint256 _partId) public view returns (uint256) {
        return partMovements[_partId].length;
    }

    function getPartMovementByIndex(uint256 _partId, uint256 _index) public view returns (Movement memory) {
        require(_index < partMovements[_partId].length, "Index out of bounds");
        return partMovements[_partId][_index];
    }

    function getPartBySerial(string memory _serialNumber) public view returns (Part memory) {
        require(partExistsBySerial[_serialNumber], "Part not found");
        uint256 id = partCount;
        for (uint256 i = 1; i <= partCount; i++) {
            if (keccak256(bytes(parts[i].serialNumber)) == keccak256(bytes(_serialNumber))) {
                id = i;
                break;
            }
        }
        require(id != 0 && parts[id].exists, "Part not found");
        return parts[id];
    }

    function getAircraftByTail(string memory _tail) public view returns (Aircraft memory) {
        require(aircraftExistsByTail[_tail], "Aircraft not found");
        uint256 id = 0;
        for (uint256 i = 1; i <= aircraftCount; i++) {
            if (keccak256(bytes(aircrafts[i].aircraft)) == keccak256(bytes(_tail))) {
                id = i;
                break;
            }
        }
        require(id != 0 && aircrafts[id].exists, "Aircraft not found");
        return aircrafts[id];
    }
}
