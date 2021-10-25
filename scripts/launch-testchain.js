const { exec } = require("child_process");
const inquirer = require("inquirer");
const fs = require("fs");

require("dotenv").config({ path: "./.env" });

async function main() {
  // update dependencies
  {
    const cmd = "git submodule update --init --recursive";
    console.log(cmd);
    const msg = await execShellCommand(cmd);
    if (msg) console.log(msg);
  }

  // get possible git tags for contracts repo
  let tags;
  {
    const cmd = "git --no-pager tag -n4";
    const cwd = "./.contracts";
    console.log(cwd, cmd);
    const msg = await execShellCommand(cmd, cwd);
    tags = msg
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((tag) =>
        tag
          .split(" ")
          .filter((d) => d.length > 0)
          .join(" ")
      );
  }

  // ask the user which gh tag to use for the contracts/deployment scripts
  const { tag } = await inquirer.prompt([
    { type: "list", name: "tag", message: "Which sense-v1 tag would you like to use?", choices: tags },
  ]);
  const tagName = tag.split(" ")[0];
  {
    const cmd = `git checkout tags/${tagName}`;
    const cwd = "./.contracts";
    console.log(cwd, cmd);
    const msg = await execShellCommand(cmd, cwd);
    console.log(msg);
  }

  // copy .env into contracts repo
  {
    const cmd = "cp .env .contracts/.env";
    console.log(cmd);
    const msg = await execShellCommand(cmd);
    if (msg) console.log(msg);
  }

  // install sub deps
  {
    const cmd = `yarn`;
    const cwd = "./.contracts";
    console.log(cwd, cmd);
    const msg = await execShellCommand(cmd, cwd);
    if (msg) console.log(msg);
  }

  // if this tag hasn't been deployed locally before
  if (!fs.existsSync(`./lib/chaindata/localhost/${tagName}`)) {
    // do a dry deploy of the contracts to get the abis and addresses
    {
      const cmd = "yarn hardhat --network hardhat deploy --export ../temp-deployment.json";
      const cwd = "./.contracts";
      console.log(cwd, cmd);
      console.log("Deploying contracts");
      // hardhat has a bug where the scripts sometimes don't load up the deploy address with enough eth,
      // so we have a retry here for good measure
      try {
        await execShellCommand(cmd, cwd);
      } catch (_) {
        await execShellCommand(cmd, cwd);
      }
    }

    // copy the abi files over to `/chaindata`
    {
      const cmd = `copyfiles -f "./.contracts/**/*.json" ./lib/chaindata/localhost/${tagName}/abis/`;
      console.log(cmd);
      const msg = await execShellCommand(cmd);
      console.log(msg);
    }

    // copy the addresses over to `/chaindata`
    {
      const deployment = JSON.parse(fs.readFileSync("./temp-deployment.json", "utf8"));
      const { contracts } = deployment;
      const addresses = {};
      for (let [name, { address }] of Object.entries(contracts)) {
        addresses[name] = { address, abiName: name };
      }
      fs.writeFileSync(`./lib/chaindata/localhost/${tagName}/addresses.json`, JSON.stringify(addresses));
      // delete temp deployments file
      await execShellCommand("rm ./temp-deployment.json");
    }
  }

  // cache the latest localhost testchain tag
  {
    const cache = { tag: tagName };
    fs.writeFileSync(`./lib/chaindata/localhost/cache.json`, JSON.stringify(cache));
  }

  // start the testchain
  console.log("Starting the testchain");
  const cmd = "yarn hardhat --network hardhat node";
  const cwd = "./.contracts";
  console.log(cwd, cmd);
  try {
    await execShellCommand(cmd, cwd, true);
  } catch (_) {
    await execShellCommand(cmd, cwd, true);
  }
}

main();

function execShellCommand(cmd, cwd = null, pipe = false) {
  return new Promise((resolve, reject) => {
    if (cwd) {
      const _process = exec(cmd, { cwd }, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        }
        resolve(stdout ? stdout : stderr);
      });
      if (pipe) _process.stdout.pipe(process.stdout);
    } else {
      const _process = exec(cmd, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        }
        resolve(stdout ? stdout : stderr);
      });
      if (pipe) _process.stdout.pipe(process.stdout);
    }
  });
}
