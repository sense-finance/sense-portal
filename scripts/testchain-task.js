const { execShellCommand } = require("./shared");
const fs = require("fs");
const ethers = require("ethers");

require("dotenv").config({ path: "./.env" });

async function main() {
  const [task, address] = process.argv.slice(2);

  if (!task) {
    console.log("No task provided");
    return;
  } else if (task === "faucet") {
    const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545/");
    const versioningContract = new ethers.Contract(
      "0xB6D6dD95cFcA9FFeA2E7a56b758543343958b49b",
      ["function version() view external returns (string memory)"],
      provider
    );

    const version = await versioningContract.version();
    // if the versioning contract exists, the testchain was deployed after the monorepo change
    const isPreMonorepo = version === undefined;

    // copy local .env into deployement folder
    {
      const cmd = `cp .env ${isPreMonorepo ? ".contracts/.env" : ".contracts/pkg/deployments"}`;
      console.log(cmd);
      try {
        await execShellCommand(cmd);
      } catch (_) {
        console.log("Must have a local .env file");
        throw new Error();
      }
    }

    const cmd = `yarn hardhat --network hardhat localhost-faucet --address ${address} --port 8545 --contracts-path ${process.cwd()}/lib/chaindata/addresses/eth-localhost/v${version}/deployment.json`;
    const cwd = isPreMonorepo ? "./.contracts" : "./.contracts/pkg/deployments";
    const msg = await execShellCommand(cmd, cwd, true);
  } else {
    console.log(`Unknown task provided ${task}`);
    return;
  }
}

main();
