const { execShellCommand } = require("./shared");
const fs = require("fs");

async function main() {
  const [task, address] = process.argv.slice(2);

  if (!task) {
    console.log("No task provided");
    return;
  } else if (task === "faucet") {
    console.log(process.cwd());
    const { tag: tagName } = JSON.parse(fs.readFileSync(`./lib/chaindata/localhost/cache.json`, "utf8"));
    console.log(tagName);
    const cmd = `yarn hardhat --network hardhat localhost-faucet --address ${address} --port 8545 --contracts-path ${process.cwd()}/lib/chaindata/localhost/${tagName}/deployment.json`;
    const cwd = "./.contracts";
    console.log(cwd, cmd);
    const msg = await execShellCommand(cmd, cwd);
    console.log(msg);
  } else {
    console.log(`Unknown task provided ${task}`);
    return;
  }
}

main();
