const { ethers, FetchRequest } = require("ethers");
const { LacchainProvider, LacchainSigner } = require("@lacchain/gas-model-provider");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
require("dotenv").config();

const network = process.argv[2];
const contractAddress = process.argv[3];
const action = process.argv[4];
const args = process.argv.slice(5);

if (!network || !["mainnet", "testnet"].includes(network)) {
  console.error("Usage: node scripts/interact.js [mainnet|testnet] [contractAddress] [action] [args...]");
  process.exit(1);
}

let PROVIDER_RPC_URL;
if (network === "mainnet") {
  PROVIDER_RPC_URL = process.env.NAAS_RPC_NODE_URL_MAINNET;
} else {
  PROVIDER_RPC_URL = process.env.NAAS_RPC_NODE_URL_TESTNET;
}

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
  const response = await axios.post(NAAS_BACKEND_API_URL + "/api/auth/login", {
    username: NAAS_USER_EMAIL,
    password: NAAS_USER_PASSWORD,
  });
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
  return await provider.getTransactionCount(userAddress, "latest");
}

async function createSigner(kmsAddress) {
  const provider = new LacchainProvider(PROVIDER_RPC_URL);
  const now = new Date();
  const expiration_date = now.getTime() + 5 * 60 * 1000;

  return new LacchainSigner(
    process.env.NAAS_USER_PRIVATE_KEY,
    provider,
    kmsAddress,
    expiration_date
  );
}

async function main() {
  const token = await getAccessToken();
  const kmsAddress = await getKMSAddress(token);
  const signer = await createSigner(kmsAddress);

  const contractArtifact = require(path.join(
    __dirname,
    "..",
    "artifacts",
    "contracts",
    "AircraftInventoryRegistry.sol",
    "AircraftInventoryRegistry.json"
  ));

  const contract = new ethers.Contract(contractAddress, contractArtifact.abi, signer);

  console.log(`Action: ${action}`);
  console.log(`Args: ${args.join(", ")}`);

  let tx;
  switch (action) {
    case "registerAircraft":
      tx = await contract.registerAircraft(...args);
      break;
    case "registerPart":
      tx = await contract.registerPart(...args);
      break;
    case "installPart":
      tx = await contract.installPart(...args);
      break;
    case "removePartTemporary":
      tx = await contract.removePartTemporary(...args);
      break;
    case "removePartPermanent":
      tx = await contract.removePartPermanent(...args);
      break;
    case "returnPartToStock":
      tx = await contract.returnPartToStock(...args);
      break;
    case "getPart":
      const part = await contract.getPart(args[0]);
      console.log("Part:", part);
      return;
    case "getAircraft":
      const aircraft = await contract.getAircraft(args[0]);
      console.log("Aircraft:", aircraft);
      return;
    default:
      console.error("Unknown action:", action);
      process.exit(1);
  }

  const receipt = await tx.wait();
  console.log("Transaction hash:", receipt.hash);
  console.log("Gas used:", receipt.gasUsed.toString());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
