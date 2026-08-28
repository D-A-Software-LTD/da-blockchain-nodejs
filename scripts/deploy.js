const { ethers, FetchRequest } = require("ethers");
const { LacchainProvider, LacchainSigner } = require("@lacchain/gas-model-provider");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
require("dotenv").config();

const network = process.argv[2];
const contractName = process.argv[3] || "AircraftInventoryRegistry";

if (!network || !["mainnet", "testnet"].includes(network)) {
  console.error("Please specify network: mainnet or testnet");
  console.error("Usage: node scripts/deploy.js [mainnet|testnet] [ContractName]");
  process.exit(1);
}

console.log(`Deploying to: ${network}`);

let PROVIDER_RPC_URL;

if (network === "mainnet") {
  PROVIDER_RPC_URL = process.env.NAAS_RPC_NODE_URL_MAINNET;
} else if (network === "testnet") {
  PROVIDER_RPC_URL = process.env.NAAS_RPC_NODE_URL_TESTNET;
}

const contractAbiPath = path.join(
  __dirname,
  "..",
  "artifacts",
  "contracts",
  `${contractName}.sol`,
  `${contractName}.json`
);

if (!fs.existsSync(contractAbiPath)) {
  console.error(`Contract artifact not found at: ${contractAbiPath}`);
  console.error("Run 'npm run compile' first");
  process.exit(1);
}

const contractAbi = require(contractAbiPath);

const originalSend = FetchRequest.prototype.send;
FetchRequest.prototype.send = async function () {
  try {
    const access_token = await getAccessToken();
    this.setHeader("Authorization", `Bearer ${access_token}`);
  } catch (error) {
    console.error("Error setting Authorization header:", error);
  }
  return originalSend.call(this);
};

async function getAccessToken() {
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

  return response.data.access_token;
}

async function getKMSAddress(access_token) {
  const response = await axios.get(process.env.NAAS_BACKEND_API_URL + "/api/user/kms-id", {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  return response.data.address;
}

async function getLatestNonce() {
  const provider = new LacchainProvider(PROVIDER_RPC_URL);
  const userAddress = ethers.computeAddress(`0x${process.env.NAAS_USER_PRIVATE_KEY}`);
  const nonce = await provider.getTransactionCount(userAddress, "latest");
  return nonce;
}

async function doDeploy(kmsAddress, nonce, trustedForwarder) {
  console.log("Contract Name:", contractAbi.contractName);
  console.log("Trusted Forwarder:", trustedForwarder);

  const now = new Date();
  const expiration_date = now.getTime() + 5 * 60 * 1000;
  console.log("Expiration Date:", expiration_date);

  const provider = new LacchainProvider(PROVIDER_RPC_URL);

  const signer = new LacchainSigner(
    process.env.NAAS_USER_PRIVATE_KEY,
    provider,
    kmsAddress,
    expiration_date
  );

  const contractFactory = new ethers.ContractFactory(
    contractAbi.abi,
    contractAbi.bytecode,
    signer
  );

  // Pass trustedForwarder as constructor argument
  const contract = await contractFactory.deploy(trustedForwarder, { nonce });
  const receipt = await contract.deploymentTransaction()?.wait();
  const contractAddress = receipt?.contractAddress;

  return contractAddress;
}

(async () => {
  console.log("Getting access token...");
  const token = await getAccessToken();
  console.log("Token obtained");

  console.log("Transaction Origin:", ethers.computeAddress(`0x${process.env.NAAS_USER_PRIVATE_KEY}`));

  let kmsAddress = process.env.NAAS_NODE_ADDRESS;

  if (!kmsAddress) {
    console.log("NAAS_NODE_ADDRESS not set, fetching from NAAS API...");
    kmsAddress = await getKMSAddress(token);
  } else {
    console.log("Using NAAS_NODE_ADDRESS from environment:", kmsAddress);
  }

  console.log("KMS Address:", kmsAddress);

  // Get trusted forwarder from environment
  const trustedForwarder = process.env.NAAS_TRUSTED_FORWARDER;
  if (!trustedForwarder) {
    console.error("NAAS_TRUSTED_FORWARDER must be set in .env file");
    process.exit(1);
  }

  console.log("Getting Latest Nonce...");
  const nonce = await getLatestNonce();
  console.log("Nonce:", nonce);

  console.log("Deploying contract...");

  const contractAddress = await doDeploy(kmsAddress, nonce, trustedForwarder);

  console.log("Contract deployed at:", contractAddress);

  const deploymentInfo = {
    network,
    contractName,
    contractAddress,
    trustedForwarder,
    deployer: ethers.computeAddress(`0x${process.env.NAAS_USER_PRIVATE_KEY}`),
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentFile = path.join(deploymentsDir, `${network}-latest.json`);
  fs.writeFileSync(deploymentFile, JSON.stringify(deploymentInfo, null, 2));
  console.log("Deployment info saved to:", deploymentFile);
})();
