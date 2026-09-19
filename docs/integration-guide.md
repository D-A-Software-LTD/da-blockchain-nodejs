# Integration Guide for External Systems

This guide explains how your inventory system should interact with the Aeronautical Inventory Blockchain API.

## Overview

```
Your Inventory System                Blockchain API                 L-Net
┌─────────────────────┐              ┌──────────────────┐           │
│                     │  HTTP/REST   │                  │           │
│  1. Register Data   │─────────────▶│  Write to BC     │──────────▶│
│                     │              │                  │           │
│  2. Store tx_hash   │◀─────────────│  Return hash     │           │
│                     │              │                  │           │
│  3. Verify anytime  │─────────────▶│  Read from BC    │◀──────────│
│                     │◀─────────────│  Compare data    │           │
└─────────────────────┘              └──────────────────┘           │
```

## Step 1: Register an Aircraft

`operator` and `workArea` are optional when registering an aircraft. They are
only needed when operational movement traceability is required.

### Request

```http
POST /api/aircraft/register
Content-Type: application/json

{
  "model": "Boeing 737-800",
  "aircraft": "N12345",
  "dn": "Distinguished Name info",
  "customer": "Acme Airlines",
  "operator": "John Doe",
  "workArea": "Maintenance Hangar A"
}
```

### Response

```json
{
  "success": true,
  "hash": "0xabc123def456...",
  "gasUsed": "52341",
  "blockNumber": 12345
}
```

### Your System Should:

```sql
INSERT INTO aircrafts (model, tail, dn, tx_hash, block_number)
VALUES ('Boeing 737-800', 'N12345', 'DN-001', '0xabc123def456...', 12345);
```

**Important:** Always store `tx_hash` and `block_number`. These are your proof of registration.

---

## Step 2: Register a Part

`operator` and `workArea` are optional when registering a part. They are
required for part movements such as installation, removal, and return to stock.

### Request

```http
POST /api/parts/register
Content-Type: application/json

{
  "serialNumber": "SN-ENG-001",
  "partNumber": "CFM56-7B-001",
  "operator": "Jane Smith",
  "workArea": "Engine Workshop",
  "note": "New engine received from supplier"
}
```

### Response

```json
{
  "success": true,
  "hash": "0xdef789abc012...",
  "gasUsed": "61234",
  "blockNumber": 12346
}
```

### Your System Should:

```sql
INSERT INTO parts (serial_number, part_number, status, tx_hash, block_number)
VALUES ('SN-ENG-001', 'CFM56-7B-001', 'IN_STOCK', '0xdef789abc012...', 12346);
```

---

## Step 3: Install a Part on an Aircraft

### Request

```http
POST /api/parts/install
Content-Type: application/json

{
  "partId": 1,
  "aircraftId": 1,
  "operator": "Jane Smith",
  "workArea": "Maintenance Hangar A",
  "note": "Engine installed on N12345"
}
```

### Response

```json
{
  "success": true,
  "hash": "0xghi345jkl678...",
  "gasUsed": "45678",
  "blockNumber": 12347
}
```

### Your System Should:

```sql
UPDATE parts 
SET status = 'INSTALLED', 
    aircraft_id = 1,
    tx_hash_install = '0xghi345jkl678...',
    block_number_install = 12347
WHERE id = 1;

INSERT INTO movements (part_id, aircraft_id, type, operator, work_area, note, tx_hash)
VALUES (1, 1, 'INSTALLED', 'Jane Smith', 'Maintenance Hangar A', 'Engine installed', '0xghi345jkl678...');
```

---

## Step 4: Verify Data Integrity

### Verify a Single Aircraft

```http
POST /api/verify/aircraft
Content-Type: application/json

{
  "aircraftId": 1,
  "expectedData": {
    "model": "Boeing 737-800",
    "aircraft": "N12345",
    "dn": "Distinguished Name info",
    "customer": "Acme Airlines",
    "active": true
  }
}
```

### Response (Valid)

```json
{
  "isValid": true,
  "aircraftId": 1,
  "blockchainData": {
    "id": "1",
    "model": "Boeing 737-800",
    "aircraft": "N12345",
    "dn": "Distinguished Name info",
    "customer": "Acme Airlines",
    "active": true
  },
  "differences": []
}
```

### Response (Invalid)

```json
{
  "isValid": false,
  "aircraftId": 1,
  "blockchainData": {
    "id": "1",
    "model": "Boeing 737-800",
    "aircraft": "N12345",
    "dn": "Distinguished Name info",
    "customer": "Acme Airlines",
    "active": true
  },
  "differences": [
    {
      "field": "model",
      "expected": "Airbus A320",
      "actual": "Boeing 737-800"
    }
  ]
}
```

---

## Step 5: Verify Transaction Exists

```http
GET /api/verify/tx/0xabc123def456...
```

### Response

```json
{
  "exists": true,
  "txHash": "0xabc123def456...",
  "blockNumber": 12345,
  "gasUsed": "52341",
  "status": "success",
  "events": [
    {
      "name": "AircraftRegistered",
      "args": {
        "aircraftId": 1,
        "model": "Boeing 737-800",
        "aircraft": "N12345"
      }
    }
  ]
}
```

---

## Step 6: Batch Verification

Verify multiple entities at once:

```http
POST /api/verify/batch
Content-Type: application/json

{
  "aircrafts": [
    {
      "id": 1,
      "data": {
        "model": "Boeing 737-800",
        "aircraft": "N12345",
        "dn": "DN-001",
        "customer": "Acme Airlines",
        "active": true
      }
    },
    {
      "id": 2,
      "data": {
        "model": "Airbus A320",
        "aircraft": "N67890",
        "dn": "DN-002",
        "customer": "Acme Airlines",
        "active": true
      }
    }
  ],
  "parts": [
    {
      "id": 1,
      "data": {
        "serialNumber": "SN-ENG-001",
        "partNumber": "CFM56-7B-001",
        "status": "INSTALLED",
        "currentAircraftId": 1
      }
    }
  ]
}
```

### Response

```json
{
  "summary": {
    "total": 3,
    "valid": 2,
    "invalid": 1
  },
  "results": [
    {
      "type": "aircraft",
      "id": 1,
      "isValid": true,
      "differences": []
    },
    {
      "type": "aircraft",
      "id": 2,
      "isValid": true,
      "differences": []
    },
    {
      "type": "part",
      "id": 1,
      "isValid": false,
      "differences": [
        {
          "field": "status",
          "expected": "INSTALLED",
          "actual": "IN_STOCK"
        }
      ]
    }
  ]
}
```

---

## Complete Workflow Example

The API requires the general key in `x-api-key`. Keep it in the `API_KEY` environment variable.

```javascript
// Your inventory system code

const apiKeyHeaders = (apiKey) => ({
  'Content-Type': 'application/json',
  'x-api-key': apiKey
});

async function registerAircraftWithBlockchain(aircraftData) {
  // 1. Send to blockchain
  const response = await fetch('http://blockchain-api:3000/api/aircraft/register', {
    method: 'POST',
    headers: apiKeyHeaders(process.env.API_KEY),
    body: JSON.stringify(aircraftData)
  });
  const result = await response.json();

  // 2. Store in YOUR database
  await db.aircrafts.create({
    model: aircraftData.model,
    tail: aircraftData.aircraft,
    dn: aircraftData.dn,
    txHash: result.hash,
    blockNumber: result.blockNumber,
    createdAt: new Date()
  });

  return result;
}

async function verifyAircraftIntegrity(aircraftId) {
  // 1. Get data from YOUR database
  const localData = await db.aircrafts.findById(aircraftId);

  // 2. Verify against blockchain
  const response = await fetch('http://blockchain-api:3000/api/verify/aircraft', {
    method: 'POST',
    headers: apiKeyHeaders(process.env.API_KEY),
    body: JSON.stringify({
      aircraftId: aircraftId,
      expectedData: {
        model: localData.model,
        aircraft: localData.tail,
        dn: localData.dn,
        active: true
      }
    })
  });
  const verification = await response.json();

  // 3. Handle result
  if (!verification.isValid) {
    console.error('Data mismatch detected!', verification.differences);
    // Alert, log, or take corrective action
  }

  return verification;
}

async function verifyTransaction(txHash) {
  const response = await fetch(`http://blockchain-api:3000/api/verify/tx/${txHash}`, {
    headers: { 'x-api-key': process.env.API_KEY }
  });
  const result = await response.json();

  if (!result.exists) {
    console.error('Transaction not found on blockchain!');
    return false;
  }

  return result.status === 'success';
}
```

---

## API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/aircraft/register` | POST | Register aircraft on blockchain |
| `/api/parts/register` | POST | Register part on blockchain |
| `/api/parts/install` | POST | Install part on aircraft |
| `/api/parts/remove/temporary` | POST | Remove part temporarily |
| `/api/parts/remove/permanent` | POST | Remove part permanently |
| `/api/parts/return` | POST | Return part to stock |
| `/api/aircraft/:id` | GET | Get aircraft from blockchain |
| `/api/parts/:id` | GET | Get part from blockchain |
| `/api/parts/:id/movements` | GET | Get part movement history |
| `/api/verify/tx/:hash` | GET | Verify transaction exists |
| `/api/verify/aircraft` | POST | Verify aircraft data |
| `/api/verify/part` | POST | Verify part data |
| `/api/verify/movements` | POST | Verify movement history |
| `/api/verify/batch` | POST | Verify multiple entities |
| `/api/contracts/status` | GET | Check service status |

---

## Best Practices

1. **Always store tx_hash** - This is your proof of blockchain registration
2. **Verify regularly** - Schedule periodic integrity checks
3. **Log mismatches** - Keep audit trail of verification results
4. **Handle failures gracefully** - Blockchain might be temporarily unavailable
5. **Use batch verification** - For bulk checks, use `/api/verify/batch`

---

## Error Handling

| HTTP Status | Meaning |
|-------------|---------|
| 200 | Success |
| 400 | Invalid request data |
| 500 | Server error or blockchain unavailable |

When you receive a 500 error, retry after a short delay. The blockchain service might be temporarily unavailable.
