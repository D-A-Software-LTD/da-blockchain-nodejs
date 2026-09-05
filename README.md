# Aeronautical Inventory Blockchain Microservice

A Node.js microservice for managing aeronautical parts inventory on the L-Net (LACChain) blockchain network. This service enables compiling, deploying, and interacting with smart contracts for aircraft parts traceability.

## Prerequisites

- Node.js v20 or higher
- npm or yarn
- Docker & Docker Compose (optional)
- A LACChain NAAS account (email/password)
- Access to a LACChain RPC node
- A private key for signing transactions

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd da-blockchain-nodejs
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
NAAS_USER_EMAIL=your_email@example.com
NAAS_USER_PASSWORD=your_password
NAAS_BACKEND_API_URL=https://naas.lacnet.com
NETWORK=testnet
NAAS_RPC_NODE_URL_TESTNET=https://testnet-naas.lacnet.com/rpc
NAAS_RPC_NODE_URL_MAINNET=https://mainnet-naas.lacnet.com/rpc
NAAS_USER_PRIVATE_KEY=your_private_key_here
PORT=3000
```

### 3. Compile Contracts

```bash
npm run compile
```

### 4. Deploy to Network

```bash
npm run deploy:testnet
# or
npm run deploy:mainnet
```

### 5. Start the API Server

```bash
npm start
# or for development with auto-reload
npm run dev
```

## Docker Deployment

```bash
docker-compose up -d
```

The API will be available at `http://localhost:3000`

## API Documentation

Once the server is running, access Swagger UI at:
```
http://localhost:3000/api-docs
```

The documentation requires `API_DOCS_USER` and `API_DOCS_PASSWORD` using Basic Auth. All `/api/...` routes also require the general API key in this header:

```http
x-api-key: value-of-API_KEY
```

All endpoints use the same `API_KEY`. It is configured in `.env` and is not stored in a database. Swagger displays the security scheme through **Authorize**.

Example:

```bash
curl -H "x-api-key: $API_KEY" \
  http://localhost:3000/api/aircraft/1
```

## API Endpoints

### Contracts

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/contracts/compile` | Compile smart contracts |
| POST | `/api/contracts/deploy` | Deploy contract to network |
| GET | `/api/contracts/status` | Check service status |

### Aircraft

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/aircraft/register` | Register a new aircraft |
| GET | `/api/aircraft/:id` | Get aircraft by ID |
| GET | `/api/aircraft/tail/:tail` | Get aircraft by tail number |

### Parts

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/parts/register` | Register a new part |
| POST | `/api/parts/install` | Install part on aircraft |
| POST | `/api/parts/remove/temporary` | Temporarily remove part |
| POST | `/api/parts/remove/permanent` | Permanently remove part |
| POST | `/api/parts/return` | Return part to stock |
| GET | `/api/parts/:id` | Get part by ID |
| GET | `/api/parts/serial/:serialNumber` | Get part by serial number |
| GET | `/api/parts/:id/movements` | Get part movement history |

### Verification

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/verify/tx/:hash` | Verify transaction exists |
| POST | `/api/verify/aircraft` | Verify aircraft data |
| POST | `/api/verify/part` | Verify part data |
| POST | `/api/verify/movements` | Verify movement history |
| POST | `/api/verify/batch` | Verify multiple entities |

## Project Structure

```
da-blockchain-nodejs/
├── contracts/
│   └── AircraftInventoryRegistry.sol    # Smart contract
├── scripts/
│   ├── compile.js                        # Standalone compilation
│   ├── deploy.js                         # LACChain deployment
│   └── interact.js                       # CLI interaction
├── src/
│   ├── server.js                         # Express API server
│   ├── routes/
│   │   ├── contracts.js                  # Contract endpoints
│   │   ├── aircraft.js                   # Aircraft endpoints
│   │   ├── parts.js                      # Parts endpoints
│   │   └── verify.js                     # Verification endpoints
│   └── services/
│       ├── blockchain.js                 # LACChain integration
│       └── verification.js               # Verification logic
├── test/
│   ├── contracts/
│   │   └── AircraftInventoryRegistry.test.js
│   └── api/
│       ├── routes.test.js
│       └── verify.test.js
├── docs/
│   ├── usage-flow.md                     # Usage flow guide
│   ├── integration-guide.md              # Integration guide for external systems
│   └── aeronautical_inventory_contract_documentation_en.md
├── Dockerfile
├── docker-compose.yml
├── hardhat.config.js
└── package.json
```

## How It Works

### One Contract for All Aircraft

This system uses a **single smart contract** (`AircraftInventoryRegistry`) to manage all aircraft and parts. You do NOT need a separate contract per aircraft. The contract maintains:

- An aircraft registry (table of all aircraft)
- A parts registry (table of all parts)
- Movement history for each part (audit trail)

### Lifecycle Flow

```
Register Aircraft → Register Part → Install Part → (Remove/Return) → Verify
```

### Verification

Your inventory system can verify data integrity at any time by comparing local data against blockchain records. See [Integration Guide](docs/integration-guide.md) for details.

For detailed step-by-step instructions, see [Usage Flow Guide](docs/usage-flow.md).

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `NAAS_USER_EMAIL` | NAAS account email | Yes |
| `NAAS_USER_PASSWORD` | NAAS account password | Yes |
| `NAAS_BACKEND_API_URL` | NAAS backend URL | Yes |
| `NETWORK` | Target network (testnet/mainnet) | Yes |
| `NAAS_RPC_NODE_URL_TESTNET` | Testnet RPC URL | Yes |
| `NAAS_RPC_NODE_URL_MAINNET` | Mainnet RPC URL | Yes |
| `NAAS_USER_PRIVATE_KEY` | Private key (without 0x) | Yes |
| `PORT` | API server port | No (default: 3000) |
| `API_DOCS_USER` | Swagger Basic Auth username | Yes |
| `API_DOCS_PASSWORD` | Swagger Basic Auth password | Yes |
| `API_KEY` | General key for all endpoints | Yes |

## License

ISC
