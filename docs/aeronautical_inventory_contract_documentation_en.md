# Aeronautical Inventory Contract Documentation

## Objective

This document proposes a traceability system for aeronautical parts in which each aircraft functions as an inventory unit and every part has a fully auditable lifecycle. That lifecycle includes installation, temporary removal, permanent removal, and return to inventory.

The recommended design combines a primary Solidity smart contract for immutable auditability with a Python backend responsible for orchestration, business-rule validation, and operational queries.

## Architectural Approach

The proposed architecture separates the operational state from the auditable record. PostgreSQL, or a similar relational database, can support fast queries and reporting, while the smart contract records the critical lifecycle events for each part.

This approach avoids overloading the blockchain with complex queries or lengthy documents, while still preserving immutable evidence of operationally relevant actions for traceability and compliance purposes.

| Layer | Recommended Technology | Responsibility |
|---|---|---|
| API and business logic | Python | Validation, domain rules, endpoints, and transaction orchestration |
| Operational persistence | PostgreSQL | Fast queries, filters, dashboards, and reports |
| On-chain audit | Solidity on an EVM/L-Net network | Immutable recording of inventory and maintenance events |

## Domain Model

The domain can be modeled around three core entities: `Aircraft`, `Part`, and `Movement`.

- `Aircraft`: Represents the aircraft, identified by its tail number (`aircraft`), model, and customer.
- `Part`: Represents the component, identified by its `serialNumber` and `partNumber`.
- `Movement`: Represents each action performed on a part, such as installation or removal, including who performed it and when it occurred.

### Recommended Part States

The following part states are recommended:

- `IN_STOCK`: The part exists and is available in inventory.
- `INSTALLED`: The part is currently installed on an aircraft.
- `REMOVED_TEMP`: The part has been removed temporarily and may be returned to inventory or reinstalled.
- `REMOVED_PERM`: The part has been removed permanently and must not be used again.

### Domain Operations

The system should support the complete lifecycle of aircraft and parts through the following core operations:

- Register an aircraft.
- Register a part.
- Install a part on an aircraft.
- Remove a part temporarily.
- Remove a part permanently.
- Return a part to inventory.
- Query the current status of a part.
- Query the parts associated with a specific aircraft.
- Query the movement history of a part.

## Recommended Contract Design

For an initial version or proof of concept, a single primary contract named `AircraftInventoryRegistry` is the most practical option. This approach reduces complexity and centralizes the most important business rules.

OpenZeppelin recommends `AccessControl` when different accounts require different permissions for sensitive operations. That pattern aligns well with administrative, maintenance, and audit roles.

### Recommended Roles

| Role | Responsibility |
|---|---|
| `ADMIN_ROLE` | Register aircraft, assign roles, and perform general administration |
| `MAINTAINER_ROLE` | Register parts, install parts, perform temporary or permanent removals, and return parts to stock |
| `AUDITOR_ROLE` | Access and audit lifecycle history, if additional application-level permission control is required |

### Recommended Data Structures

```solidity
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
```

These structures make it possible to maintain the current state in `storage` while also preserving a historical record of changes aligned with traceability requirements and event-based indexing practices.

### Recommended Enumerations

```solidity
enum PartStatus {
    IN_STOCK,
    INSTALLED,
    REMOVED_TEMP,
    REMOVED_PERM
}

enum MovementType {
    REGISTERED,
    INSTALLED,
    REMOVED_TEMP,
    REMOVED_PERM,
    RETURNED_TO_STOCK
}
```

## Core Contract Functions

The minimum recommended contract interface includes the following functions:

- `registerAircraft(string model, string aircraft, string dn, string customer, string operator, string workArea)` — `operator` and `workArea` are optional metadata.
- `registerPart(string serialNumber, string partNumber, string operator, string workArea, string note)` — `operator` and `workArea` are optional at registration.
- `installPart(uint256 partId, uint256 aircraftId, string operator, string workArea, string note)`
- `removePartTemporary(uint256 partId, string operator, string workArea, string note)`
- `removePartPermanent(uint256 partId, string operator, string workArea, string note)`
- `returnPartToStock(uint256 partId, string operator, string workArea, string note)`

`operator` and `workArea` are required for part movement functions (`installPart`,
`removePartTemporary`, `removePartPermanent`, and `returnPartToStock`).
- `getPart(uint256 partId)`
- `getAircraft(uint256 aircraftId)`
- `getPartMovementCount(uint256 partId)`
- `getPartMovementByIndex(uint256 partId, uint256 index)`

The query functions return the current state, while movement records can be consumed either through emitted events or through on-chain structures, depending on the needs of the backend or the auditor.

## Recommended Events

Events are especially important because they simplify indexing, auditing, and synchronization with external services.

```solidity
event AircraftRegistered(uint256 indexed aircraftId, string model, string aircraft, string dn, string customer, string operator, string workArea);
event PartRegistered(uint256 indexed partId, string serialNumber, string partNumber, string operator, string workArea);
event PartInstalled(uint256 indexed partId, uint256 indexed aircraftId, string operator, string workArea, string note);
event PartRemovedTemporary(uint256 indexed partId, uint256 indexed aircraftId, string operator, string workArea, string note);
event PartRemovedPermanent(uint256 indexed partId, uint256 indexed aircraftId, string operator, string workArea, string note);
event PartReturnedToStock(uint256 indexed partId, string operator, string workArea, string note);
```

Recording events in addition to storing contract state makes it possible to reconstruct lifecycle history and connect indexers or reporting processes without relying exclusively on complex contract reads.

## Key Business Rules

The contract should enforce a minimum set of rules to preserve inventory integrity:

- A part cannot be installed if it is already installed.
- A permanently removed part cannot be reinstalled.
- An aircraft must exist before a part can be assigned to it.
- A part must exist before it can be installed or removed.
- A temporary removal must release the relationship between the part and the aircraft while still allowing the part to return to inventory.
- A permanent removal must prevent any future reuse of the part.

## Design Considerations

Numeric IDs should be used as internal primary keys, while `serialNumber` and `aircraft` should remain the unique business identifiers. This pattern simplifies lookups and data access in Solidity.

It is not advisable to store full documents, lengthy reports, or binary files on-chain. In those cases, only hashes, external identifiers, or references to off-chain storage should be recorded.

## Evolution Toward Multiple Contracts

If the project grows, the design can be split into multiple specialized contracts.

| Contract | Responsibility |
|---|---|
| `AircraftRegistry` | Aircraft registration and administration |
| `PartRegistry` | Part registration and primary metadata |
| `PartLifecycleManager` | Installation, removal, and lifecycle traceability |

For an MVP or proof of concept, however, a single contract remains the simplest and most practical option.

## Python Integration

Python is a strong fit for the application layer in this architecture. The backend can receive business operations, validate them, persist them in an operational database, and then submit the transaction to the smart contract using `web3.py`.

A typical flow would be as follows:

1. A client requests the installation or removal of a part.
2. The Python API validates the request.
3. The API records the operation in PostgreSQL for operational reporting and querying.
4. The API invokes the smart contract on the blockchain network.
5. The contract updates its state and emits the corresponding event.

## Recommended Next Deliverable

The next natural deliverable for this design is a technical package composed of three parts:

- A complete Solidity smart contract.
- A Python API built with FastAPI.
- An integration script using `web3.py`.
