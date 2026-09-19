# Usage Flow Guide / Guía de Flujo de Uso

This document explains step-by-step how to use the Aeronautical Inventory Blockchain system. It is designed for junior programmers and students.

---

## Table of Contents

1. [Understanding the System](#understanding-the-system)
2. [Setup and Configuration](#setup-and-configuration)
3. [Workflow: Register an Aircraft](#workflow-register-an-aircraft)
4. [Workflow: Register and Install a Part](#workflow-register-and-install-a-part)
5. [Workflow: Remove and Return Parts](#workflow-remove-and-return-parts)
6. [How to Verify Everything Works](#how-to-verify-everything-works)
7. [Common Errors and Solutions](#common-errors-and-solutions)

---

## Understanding the System

### What is this system?

This is a blockchain-based traceability system for aircraft parts. Think of it like a digital ledger that records:

- Which aircraft exist in your inventory
- Which parts exist in your inventory
- When a part was installed on an aircraft
- When a part was removed from an aircraft
- Who performed each action and when

### Key Concept: One Contract for Everything

**You do NOT need a separate smart contract for each aircraft.** The system uses ONE contract (`AircraftInventoryRegistry`) that acts like a database table on the blockchain. This contract stores:

- A list of all aircraft (like rows in a spreadsheet)
- A list of all parts (like rows in another spreadsheet)
- A history of movements for each part

### The Data Model

```
AIRCRAFT                    PARTS                       MOVEMENTS
┌────┬────────┬──────┐     ┌────┬──────────┬─────────┐  ┌────────┬─────┬──────────┐
│ ID │ Tail   │Model │     │ ID │ Serial#  │ Status  │  │ PartID │Type │ Timestamp│
├────┼────────┼──────┤     ├────┼──────────┼─────────┤  ├────────┼─────┼──────────┤
│ 1  │ N12345 │B737  │     │ 1  │ SN-001   │INSTALLED│  │ 1      │INST │ 2024-01  │
│ 2  │ N67890 │A320  │     │ 2  │ SN-002   │IN_STOCK │  │ 1      │TEMP │ 2024-02  │
└────┴────────┴──────┘     └────┴──────────┴─────────┘  └────────┴─────┴──────────┘
```

### Part Status Values

| Status | Meaning |
|--------|---------|
| `IN_STOCK` | Part is in inventory, ready to use |
| `INSTALLED` | Part is currently installed on an aircraft |
| `REMOVED_TEMP` | Part was temporarily removed, can be reinstalled |
| `REMOVED_PERM` | Part was permanently removed, cannot be used again |

---

## Setup and Configuration

### Step 1: Install Dependencies

Open a terminal and run:

```bash
cd da-blockchain-nodejs
npm install
```

This downloads all the required packages.

### Step 2: Configure Environment Variables

Copy the example file:

```bash
cp .env.example .env
```

Open `.env` in a text editor and fill in your values:

```env
NAAS_USER_EMAIL=your_email@example.com
NAAS_USER_PASSWORD=your_password
NAAS_BACKEND_API_URL=https://naas.lacnet.com
NETWORK=testnet
NAAS_RPC_NODE_URL_TESTNET=https://testnet-naas.lacnet.com/rpc
NAAS_RPC_NODE_URL_MAINNET=https://mainnet-naas.lacnet.com/rpc
NAAS_USER_PRIVATE_KEY=your_private_key_here
PORT=3000

# Swagger Basic Auth
API_DOCS_USER=docs
API_DOCS_PASSWORD=use-a-strong-password

# Configure API_KEY from .env.example with a unique random value.
```

**Important:** Never commit the `.env` file to git. It contains secrets.

### API Authentication

Swagger is protected with Basic Auth. Use the values from `API_DOCS_USER` and `API_DOCS_PASSWORD` when opening `/api-docs`.

Every `/api/...` request also needs the general API key:

```bash
curl -H "x-api-key: $API_KEY" \
  http://localhost:3000/api/aircraft/1
```

For the examples below, send `API_KEY` as the `x-api-key` header.

### Step 3: Compile the Smart Contract

```bash
npm run compile
```

You should see: `Compiled 1 Solidity file successfully`

### Step 4: Deploy the Contract

```bash
npm run deploy:testnet
```

You should see: `Contract deployed at: 0x...`

Save this address. You will need it for API calls.

### Step 5: Start the API Server

```bash
npm start
```

The server starts at `http://localhost:3000`

---

## Workflow: Register an Aircraft

### What happens on the blockchain?

When you register an aircraft, the smart contract:
1. Checks the aircraft doesn't already exist (by tail number)
2. Creates a new aircraft record with a unique ID
3. Emits an `AircraftRegistered` event

### Step-by-Step

#### 1. Register an Aircraft

`operator` and `workArea` are optional for aircraft registration. They are
required only for part movements.

```bash
curl -X POST http://localhost:3000/api/aircraft/register \
  -H "Content-Type: application/json" \
  -d '{
    "model": "Boeing 737-800",
    "aircraft": "N12345",
    "dn": "Distinguished Name info",
    "customer": "Acme Airlines",
    "operator": "John Doe",
    "workArea": "Maintenance Hangar A"
  }'
```

**Response:**
```json
{
  "success": true,
  "hash": "0xabc123...",
  "gasUsed": "52341",
  "blockNumber": 12345
}
```

**What each field means:**
- `hash`: The transaction hash (unique identifier on blockchain)
- `gasUsed`: How much gas was consumed
- `blockNumber`: Which block confirmed this transaction

#### 2. Verify the Aircraft Was Registered

```bash
curl http://localhost:3000/api/aircraft/1
```

**Response:**
```json
{
  "id": "1",
  "model": "Boeing 737-800",
  "aircraft": "N12345",
  "dn": "Distinguished Name info",
  "customer": "Acme Airlines",
  "active": true
}
```

**What to check:**
- `id`: Should be "1" (first aircraft)
- `aircraft`: Should match the tail number you registered
- `active`: Should be `true`

#### 3. Verify by Tail Number

```bash
curl http://localhost:3000/api/aircraft/tail/N12345
```

This returns the same information but searches by tail number instead of ID.

---

## Workflow: Register and Install a Part

### What happens on the blockchain?

1. **Register Part**: Creates a new part record with status `IN_STOCK`
2. **Install Part**: Changes status to `INSTALLED` and links to an aircraft

### Step-by-Step

#### 1. Register a Part

`operator` and `workArea` are optional for part registration. They are required
for subsequent part movements such as installation, removal, or return to stock.

```bash
curl -X POST http://localhost:3000/api/parts/register \
  -H "Content-Type: application/json" \
  -d '{
    "serialNumber": "SN-ENG-001",
    "partNumber": "CFM56-7B-001",
    "operator": "Jane Smith",
    "workArea": "Engine Workshop",
    "note": "New engine received from supplier"
  }'
```

**Response:**
```json
{
  "success": true,
  "hash": "0xdef456...",
  "gasUsed": "61234",
  "blockNumber": 12346
}
```

#### 2. Verify the Part Exists

```bash
curl http://localhost:3000/api/parts/1
```

**Response:**
```json
{
  "id": "1",
  "serialNumber": "SN-ENG-001",
  "partNumber": "CFM56-7B-001",
  "status": "IN_STOCK",
  "currentAircraftId": "0"
}
```

**What to check:**
- `status`: Should be `IN_STOCK` (ready to install)
- `currentAircraftId`: Should be `0` (not installed anywhere yet)

#### 3. Install the Part on an Aircraft

```bash
curl -X POST http://localhost:3000/api/parts/install \
  -H "Content-Type: application/json" \
  -d '{
    "partId": 1,
    "aircraftId": 1,
    "operator": "Jane Smith",
    "workArea": "Maintenance Hangar A",
    "note": "Engine installed on N12345"
  }'
```

**Response:**
```json
{
  "success": true,
  "hash": "0xghi789...",
  "gasUsed": "45678",
  "blockNumber": 12347
}
```

#### 4. Verify Installation

```bash
curl http://localhost:3000/api/parts/1
```

**Response:**
```json
{
  "id": "1",
  "serialNumber": "SN-ENG-001",
  "partNumber": "CFM56-7B-001",
  "status": "INSTALLED",
  "currentAircraftId": "1"
}
```

**What to check:**
- `status`: Should now be `INSTALLED`
- `currentAircraftId`: Should be `1` (linked to aircraft N12345)

#### 5. Check the Movement History

```bash
curl http://localhost:3000/api/parts/1/movements
```

**Response:**
```json
{
  "movements": [
    {
      "partId": "1",
      "aircraftId": "0",
      "movementType": "REGISTERED",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "operator": "Jane Smith",
      "workArea": "Engine Workshop",
      "note": "New engine received from supplier"
    },
    {
      "partId": "1",
      "aircraftId": "1",
      "movementType": "INSTALLED",
      "timestamp": "2024-01-16T14:20:00.000Z",
      "operator": "Jane Smith",
      "workArea": "Maintenance Hangar A",
      "note": "Engine installed on N12345"
    }
  ]
}
```

This shows the complete audit trail of the part.

---

## Workflow: Remove and Return Parts

### Temporary Removal

A temporary removal means the part can be reinstalled later.

```bash
curl -X POST http://localhost:3000/api/parts/remove/temporary \
  -H "Content-Type: application/json" \
  -d '{
    "partId": 1,
    "operator": "John Doe",
    "workArea": "Maintenance Hangar A",
    "note": "Engine removed for inspection"
  }'
```

After this, the part status changes to `REMOVED_TEMP`.

### Return to Stock

After inspection, return the part to inventory:

```bash
curl -X POST http://localhost:3000/api/parts/return \
  -H "Content-Type: application/json" \
  -d '{
    "partId": 1,
    "operator": "John Doe",
    "workArea": "Engine Workshop",
    "note": "Inspection complete, part returned to stock"
  }'
```

After this, the part status changes back to `IN_STOCK`.

### Permanent Removal

A permanent removal means the part can NEVER be used again.

```bash
curl -X POST http://localhost:3000/api/parts/remove/permanent \
  -H "Content-Type: application/json" \
  -d '{
    "partId": 1,
    "operator": "John Doe",
    "workArea": "Scrap Yard",
    "note": "Engine beyond repair, scrapped"
  }'
```

After this, the part status changes to `REMOVED_PERM` and cannot be reinstalled.

---

## How to Verify Everything Works

### Method 1: Using curl Commands

Use the verification commands shown in each workflow above.

### Method 2: Using Swagger UI

1. Open `http://localhost:3000/api-docs` in your browser and enter the Basic Auth credentials
2. Click **Authorize** and provide the key for the selected endpoint
3. Click on any endpoint and then **Try it out**
4. Fill in the parameters
5. Click "Execute"
6. Read the response

### Method 3: Check Blockchain Directly

If you have access to a block explorer for the L-Net network:

1. Use the transaction hash from the API response
2. Search for it in the block explorer
3. You will see the transaction details and emitted events

### Method 4: Using the CLI Interact Script

```bash
# Get part info
node scripts/interact.js testnet 0xCONTRACT_ADDRESS getPart 1

# Get aircraft info
node scripts/interact.js testnet 0xCONTRACT_ADDRESS getAircraft 1
```

---

## Common Errors and Solutions

### Error: "Part already registered"

**Cause:** You tried to register a part with a serial number that already exists.

**Solution:** Use a different serial number, or check if the part is already registered.

### Error: "Part is not in stock"

**Cause:** You tried to install a part that is already installed or permanently removed.

**Solution:** Check the part status first:
```bash
curl http://localhost:3000/api/parts/PART_ID
```

### Error: "Aircraft does not exist"

**Cause:** You tried to install a part on an aircraft that hasn't been registered.

**Solution:** Register the aircraft first, then install the part.

### Error: "Part is not installed"

**Cause:** You tried to remove a part that isn't currently installed.

**Solution:** Check the part status. It must be `INSTALLED` to be removed.

### Error: "Not authorized"

**Cause:** The transaction was sent from an account that is not the contract owner.

**Solution:** Ensure you're using the correct private key in your `.env` file.

### Error: "NAAS_USER_EMAIL and NAAS_USER_PASSWORD must be set"

**Cause:** The `.env` file is missing or not configured.

**Solution:** Copy `.env.example` to `.env` and fill in your credentials.

---

## Quick Reference: Complete Workflow

Here is the complete sequence of API calls for a typical workflow:

```bash
# 1. Register an aircraft
curl -X POST http://localhost:3000/api/aircraft/register \
  -H "Content-Type: application/json" \
  -d '{"model":"B737","aircraft":"N12345","dn":"DN-001","customer":"Acme Airlines","operator":"Admin","workArea":"Hangar"}'

# 2. Register a part
curl -X POST http://localhost:3000/api/parts/register \
  -H "Content-Type: application/json" \
  -d '{"serialNumber":"SN-001","partNumber":"PN-001","operator":"Admin","workArea":"Workshop","note":"New part"}'

# 3. Install part on aircraft
curl -X POST http://localhost:3000/api/parts/install \
  -H "Content-Type: application/json" \
  -d '{"partId":1,"aircraftId":1,"operator":"Admin","workArea":"Hangar","note":"Installed"}'

# 4. Verify part is installed
curl http://localhost:3000/api/parts/1

# 5. Check movement history
curl http://localhost:3000/api/parts/1/movements

# 6. Remove part temporarily
curl -X POST http://localhost:3000/api/parts/remove/temporary \
  -H "Content-Type: application/json" \
  -d '{"partId":1,"operator":"Admin","workArea":"Hangar","note":"Removed for inspection"}'

# 7. Return part to stock
curl -X POST http://localhost:3000/api/parts/return \
  -H "Content-Type: application/json" \
  -d '{"partId":1,"operator":"Admin","workArea":"Workshop","note":"Returned"}'
```

---

## Summary

| Action | API Endpoint | Blockchain Effect |
|--------|--------------|-------------------|
| Register Aircraft | `POST /api/aircraft/register` | Creates aircraft record |
| Register Part | `POST /api/parts/register` | Creates part (IN_STOCK) |
| Install Part | `POST /api/parts/install` | Status → INSTALLED |
| Remove Temporary | `POST /api/parts/remove/temporary` | Status → REMOVED_TEMP |
| Remove Permanent | `POST /api/parts/remove/permanent` | Status → REMOVED_PERM |
| Return to Stock | `POST /api/parts/return` | Status → IN_STOCK |
| Get Part | `GET /api/parts/:id` | Read-only query |
| Get Movements | `GET /api/parts/:id/movements` | Read-only query |
