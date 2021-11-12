const { execShellCommand } = require("./shared");
const fs = require("fs");

require("dotenv").config({ path: "./.env" });

async function main() {
  const [task, address] = process.argv.slice(2);

  if (!task) {
    console.log("No task provided");
    return;
  } else if (task === "faucet") {
    const { tag: tagName } = JSON.parse(fs.readFileSync(`./lib/chaindata/localhost/cache.json`, "utf8"));
    const preMonorepoTags = ["v0.2.1", "v0.2", "v0.1", "v0"];
    const isPreMonorepo = preMonorepoTags.includes(tagName);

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

    const cmd = `yarn hardhat --network hardhat localhost-faucet --address ${address} --port 8545 --contracts-path ${process.cwd()}/lib/chaindata/localhost/${tagName}/deployment.json`;
    const cwd = isPreMonorepo ? "./.contracts" : "./.contracts/pkg/deployments";
    const msg = await execShellCommand(cmd, cwd);
  } else {
    console.log(`Unknown task provided ${task}`);
    return;
  }
}

main();
