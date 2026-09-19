const { LacchainProvider, LacchainSigner } = require("@lacchain/gas-model-provider");
const { ethers, FetchRequest } = require("ethers");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
require("dotenv").config();

// Patch FetchRequest to inject Authorization header
const originalSend = FetchRequest.prototype.send;
FetchRequest.prototype.send = async function () {
  try {
    const access_token = await getGlobalAccessToken();
    this.setHeader("Authorization", `Bearer ${access_token}`);
  } catch (error) {
    console.error("Error setting Authorization header:", error.message);
  }
  return originalSend.call(this);
};

let cachedToken = null;
let tokenExpiry = 0;

function getTokenExpiry(accessToken) {
  try {
    const payload = accessToken.split(".")[1];
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));

    if (Number.isFinite(decoded.exp)) {
      // Refresh five minutes before the token expires.
      return decoded.exp * 1000 - 5 * 60 * 1000;
    }
  } catch {
    // Fall back to a conservative lifetime for non-JWT access tokens.
  }

  return Date.now() + 5 * 60 * 1000;
}

async function getGlobalAccessToken() {
  if (cachedToken && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  const { NAAS_USER_EMAIL, NAAS_USER_PASSWORD, NAAS_BACKEND_API_URL } = process.env;

  if (!NAAS_USER_EMAIL || !NAAS_USER_PASSWORD) {
    throw new Error("NAAS_USER_EMAIL and NAAS_USER_PASSWORD must be set in .env file");
  }

  const response = await axios.post(NAAS_BACKEND_API_URL + "/api/auth/login", {
    username: NAAS_USER_EMAIL,
    password: NAAS_USER_PASSWORD,
  });

  if (!response.data?.access_token) {
    throw new Error("No access_token in response");
  }

  cachedToken = response.data.access_token;
  tokenExpiry = getTokenExpiry(cachedToken);

  return cachedToken;
}

class BlockchainService {
  constructor() {
    this.provider = null;
    this.signer = null;
    this.contract = null;
    this.network = process.env.NETWORK || "testnet";
    this.initialized = false;
    // Serializa las transacciones para evitar que dos solicitudes obtengan
    // y envíen el mismo nonce simultáneamente.
    this.transactionQueue = Promise.resolve();
  }

  async init() {
    const rpcUrl =
      this.network === "mainnet"
        ? process.env.NAAS_RPC_NODE_URL_MAINNET
        : process.env.NAAS_RPC_NODE_URL_TESTNET;

    if (!rpcUrl) {
      throw new Error("RPC URL not configured for network: " + this.network);
    }

    this.provider = new LacchainProvider(rpcUrl);

    let kmsAddress = process.env.NAAS_NODE_ADDRESS;

    if (!kmsAddress) {
      console.log("NAAS_NODE_ADDRESS not set, fetching from NAAS API...");
      const token = await this.getAccessToken();
      kmsAddress = await this.getKMSAddress(token);
    } else {
      console.log("Using NAAS_NODE_ADDRESS from environment:", kmsAddress);
    }

    const now = new Date();
    const expiration_date = now.getTime() + 5 * 60 * 1000;

    const lacchainSigner = new LacchainSigner(
      process.env.NAAS_USER_PRIVATE_KEY,
      this.provider,
      kmsAddress,
      expiration_date
    );
    this.signer = new ethers.NonceManager(lacchainSigner);

    const deploymentFile = path.join(
      __dirname,
      "..",
      "..",
      "deployments",
      `${this.network}-latest.json`
    );

    if (fs.existsSync(deploymentFile)) {
      const deployment = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
      const contractArtifact = this.loadContractArtifact("AircraftInventoryRegistry");
      this.contract = new ethers.Contract(
        deployment.contractAddress,
        contractArtifact.abi,
        this.signer
      );
      this.initialized = true;
      console.log("Connected to contract at:", deployment.contractAddress);
    } else {
      console.warn("No deployment found for network:", this.network);
    }
  }

  loadContractArtifact(contractName) {
    const artifactPath = path.join(
      __dirname,
      "..",
      "..",
      "artifacts",
      "contracts",
      `${contractName}.sol`,
      `${contractName}.json`
    );
    return JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  }

  async getAccessToken() {
    return await getGlobalAccessToken();
  }

  async getKMSAddress(access_token) {
    const response = await axios.get(process.env.NAAS_BACKEND_API_URL + "/api/user/kms-id", {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    return response.data.address;
  }

  async sendTransaction(method, args) {
    const operation = this.transactionQueue.then(() =>
      this.sendTransactionSerially(method, args)
    );

    // Una operación fallida no debe bloquear las siguientes transacciones.
    this.transactionQueue = operation.catch(() => undefined);
    return operation;
  }

  async sendTransactionSerially(method, args) {
    if (!this.initialized || !this.contract) {
      throw new Error("Blockchain service not initialized");
    }

    let receipt;
    try {
      // NonceManager obtiene el nonce pendiente y lo incrementa de forma
      // segura para la siguiente transacción.
      const tx = await this.contract[method](...args);
      receipt = await tx.wait();
    } catch (error) {
      // Si el envío falla, descartar el nonce local para resincronizarlo con
      // el estado pendiente real de la red en la siguiente operación.
      this.signer.reset();
      throw error;
    }

    const events = receipt.logs
      .map((log) => {
        try {
          return this.contract.interface.parseLog({
            topics: log.topics,
            data: log.data,
          });
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    const aircraftRegistered = events.find((event) => event.name === "AircraftRegistered");
    const partRegistered = events.find((event) => event.name === "PartRegistered");

    const result = {
      hash: receipt.hash,
      gasUsed: receipt.gasUsed.toString(),
      blockNumber: receipt.blockNumber,
    };

    if (aircraftRegistered) {
      result.aircraftId = aircraftRegistered.args[0].toString();
    }

    if (partRegistered) {
      result.partId = partRegistered.args[0].toString();
    }

    return result;
  }

  async callView(method, args) {
    if (!this.initialized || !this.contract) {
      throw new Error("Blockchain service not initialized");
    }

    return await this.contract[method](...args);
  }

  async compileContract() {
    const hre = require("hardhat");
    await hre.run("compile");
    return { success: true, message: "Contracts compiled successfully" };
  }

  async deployContract() {
    const hre = require("hardhat");
    const token = await this.getAccessToken();
    const kmsAddress = await this.getKMSAddress(token);

    const contractArtifact = this.loadContractArtifact("AircraftInventoryRegistry");

    const now = new Date();
    const expiration_date = now.getTime() + 5 * 60 * 1000;

    const contractFactory = new ethers.ContractFactory(
      contractArtifact.abi,
      contractArtifact.bytecode,
      this.signer
    );

    const trustedForwarder = process.env.NAAS_TRUSTED_FORWARDER;
    if (!trustedForwarder) {
      throw new Error("NAAS_TRUSTED_FORWARDER must be set in .env file");
    }

    const contract = await contractFactory.deploy(trustedForwarder);
    const receipt = await contract.deploymentTransaction()?.wait();
    const contractAddress = receipt?.contractAddress;

    const deploymentsDir = path.join(__dirname, "..", "..", "deployments");
    if (!fs.existsSync(deploymentsDir)) {
      fs.mkdirSync(deploymentsDir, { recursive: true });
    }

    const deploymentInfo = {
      network: this.network,
      contractName: "AircraftInventoryRegistry",
      contractAddress,
      trustedForwarder,
      deployer: await this.signer.getAddress(),
      deployedAt: new Date().toISOString(),
    };

    const deploymentFile = path.join(deploymentsDir, `${this.network}-latest.json`);
    fs.writeFileSync(deploymentFile, JSON.stringify(deploymentInfo, null, 2));

    return deploymentInfo;
  }

  get isInitialized() {
    return this.initialized;
  }
}

module.exports = new BlockchainService();
