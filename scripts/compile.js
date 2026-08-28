const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Compiling smart contracts...");

  await hre.run("compile");

  const artifactsDir = path.join(__dirname, "..", "artifacts", "contracts");
  const contracts = fs.readdirSync(artifactsDir);

  console.log("Compiled contracts:");
  contracts.forEach(contract => {
    console.log(`  - ${contract}`);
  });

  console.log("Compilation successful!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
