# Microservicio Blockchain de Inventario Aeronáutico

Un microservicio Node.js para gestionar el inventario de piezas aeronáuticas en la red blockchain L-Net (LACChain). Este servicio permite compilar, deployar e interactuar con smart contracts para la trazabilidad de piezas de aeronaves.

## Requisitos Previos

- Node.js v20 o superior
- npm o yarn
- Docker & Docker Compose (opcional)
- Una cuenta NAAS de LACChain (email/password)
- Acceso a un nodo RPC de LACChain
- Una clave privada para firmar transacciones

## Inicio Rápido

### 1. Clonar e Instalar

```bash
git clone <repository-url>
cd da-blockchain-nodejs
npm install
```

### 2. Configurar Variables de Entorno

```bash
cp .env.example .env
```

Editar `.env` con tus credenciales:

```env
NAAS_USER_EMAIL=tu_email@ejemplo.com
NAAS_USER_PASSWORD=tu_password
NAAS_BACKEND_API_URL=https://naas.lacnet.com
NETWORK=testnet
NAAS_RPC_NODE_URL_TESTNET=https://testnet-naas.lacnet.com/rpc
NAAS_RPC_NODE_URL_MAINNET=https://mainnet-naas.lacnet.com/rpc
NAAS_USER_PRIVATE_KEY=tu_clave_privada_aqui
PORT=3000
```

### 3. Compilar Contratos

```bash
npm run compile
```

### 4. Deployar a la Red

```bash
npm run deploy:testnet
# o
npm run deploy:mainnet
```

### 5. Iniciar el Servidor API

```bash
npm start
# o para desarrollo con auto-recarga
npm run dev
```

## Deploy con Docker

```bash
docker-compose up -d
```

La API estará disponible en `http://localhost:3000`

## Documentación de la API

Una vez que el servidor esté funcionando, accede a Swagger UI en:
```
http://localhost:3000/api-docs
```

La documentación solicita `API_DOCS_USER` y `API_DOCS_PASSWORD` mediante Basic Auth. Todas las rutas `/api/...` requieren además la clave general configurada en el header:

```http
x-api-key: valor-de-API_KEY
```

Todos los endpoints usan la misma clave `API_KEY`. Se configura en `.env` y no se almacena en una base de datos. Swagger muestra el esquema de seguridad en **Authorize**.

Ejemplo:

```bash
curl -H "x-api-key: $API_KEY" \
  http://localhost:3000/api/aircraft/1
```

## Endpoints de la API

### Contratos

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/contracts/compile` | Compilar contratos smart |
| POST | `/api/contracts/deploy` | Deployar contrato a la red |
| GET | `/api/contracts/status` | Verificar estado del servicio |

### Aeronaves

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/aircraft/register` | Registrar una nueva aeronave |
| GET | `/api/aircraft/:id` | Obtener aeronave por ID |
| GET | `/api/aircraft/tail/:tail` | Obtener aeronave por matrícula |

### Piezas

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/parts/register` | Registrar una nueva pieza |
| POST | `/api/parts/install` | Instalar pieza en aeronave |
| POST | `/api/parts/remove/temporary` | Remover pieza temporalmente |
| POST | `/api/parts/remove/permanent` | Remover pieza permanentemente |
| POST | `/api/parts/return` | Retornar pieza a inventario |
| GET | `/api/parts/:id` | Obtener pieza por ID |
| GET | `/api/parts/serial/:serialNumber` | Obtener pieza por número de serie |
| GET | `/api/parts/:id/movements` | Obtener historial de movimientos |

### Verificación

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/verify/tx/:hash` | Verificar que una transacción existe |
| POST | `/api/verify/aircraft` | Verificar datos de aeronave |
| POST | `/api/verify/part` | Verificar datos de pieza |
| POST | `/api/verify/movements` | Verificar historial de movimientos |
| POST | `/api/verify/batch` | Verificar múltiples entidades |

## Estructura del Proyecto

```
da-blockchain-nodejs/
├── contracts/
│   └── AircraftInventoryRegistry.sol    # Smart contract
├── scripts/
│   ├── compile.js                        # Compilación standalone
│   ├── deploy.js                         # Deploy a LACChain
│   └── interact.js                       # Interacción CLI
├── src/
│   ├── server.js                         # Servidor API Express
│   ├── routes/
│   │   ├── contracts.js                  # Endpoints de contratos
│   │   ├── aircraft.js                   # Endpoints de aeronaves
│   │   ├── parts.js                      # Endpoints de piezas
│   │   └── verify.js                     # Endpoints de verificación
│   └── services/
│       ├── blockchain.js                 # Integración LACChain
│       └── verification.js               # Lógica de verificación
├── test/
│   ├── contracts/
│   │   └── AircraftInventoryRegistry.test.js
│   └── api/
│       ├── routes.test.js
│       └── verify.test.js
├── docs/
│   ├── usage-flow.md                     # Guía de flujo de uso
│   ├── integration-guide.md              # Guía de integración para sistemas externos
│   └── aeronautical_inventory_contract_documentation_en.md
├── Dockerfile
├── docker-compose.yml
├── hardhat.config.js
└── package.json
```

## Cómo Funciona

### Un Contrato para Todas las Aeronaves

Este sistema utiliza **un solo smart contract** (`AircraftInventoryRegistry`) para gestionar todas las aeronaves y piezas. NO necesitas un contrato separado por cada aeronave. El contrato mantiene:

- Un registro de aeronaves (tabla de todas las aeronaves)
- Un registro de piezas (tabla de todas las piezas)
- Historial de movimientos para cada pieza (cadena de auditoría)

### Flujo del Ciclo de Vida

```
Registrar Aeronave → Registrar Pieza → Instalar Pieza → (Remover/Retornar) → Verificar
```

### Verificación

Tu sistema de inventarios puede verificar la integridad de los datos en cualquier momento comparando los datos locales contra los registros en blockchain. Ver la [Guía de Integración](docs/integration-guide.md) para más detalles.

Para instrucciones detalladas paso a paso, ver la [Guía de Flujo de Uso](docs/usage-flow.md).

## Variables de Entorno

| Variable | Descripción | Requerida |
|----------|-------------|-----------|
| `NAAS_USER_EMAIL` | Email de cuenta NAAS | Sí |
| `NAAS_USER_PASSWORD` | Contraseña de cuenta NAAS | Sí |
| `NAAS_BACKEND_API_URL` | URL del backend NAAS | Sí |
| `NETWORK` | Red objetivo (testnet/mainnet) | Sí |
| `NAAS_RPC_NODE_URL_TESTNET` | URL RPC del testnet | Sí |
| `NAAS_RPC_NODE_URL_MAINNET` | URL RPC del mainnet | Sí |
| `NAAS_USER_PRIVATE_KEY` | Clave privada (sin 0x) | Sí |
| `PORT` | Puerto del servidor API | No (default: 3000) |
| `API_DOCS_USER` | Usuario Basic Auth de Swagger | Sí |
| `API_DOCS_PASSWORD` | Contraseña Basic Auth de Swagger | Sí |
| `API_KEY` | Clave general de todos los endpoints | Sí |

## Licencia

ISC
