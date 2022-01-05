import { NextApiRequest, NextApiResponse } from "next";
import withApiHandler from "@/lib/api/withApiHandler";
import { ethers } from "ethers";

import { findAddress } from "@/lib/contracts";
import { getProvider } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";
import { dayjs } from "@/lib/dayjs";

const MINT_AMOUNT = ethers.utils.parseEther("5");
const GAS_LIMIT = 250000;
const MINIMAL_TOKEN_ABI = ["function mint(address,uint256) external"];

// a cache of account addresses -> the next time this account can use the faucet again
const accountCache = {};

function getMnemonic(network: SupportedNetworks) {
  switch (network) {
    case "eth-localhost":
      return process.env.MNEMONIC;
    default:
      return null;
  }
}

function getSupportedTargets(network: SupportedNetworks) {
  switch (network) {
    case "eth-localhost":
      return ["cDAI", "cUSDT", "cETH", "f8-DAI", "f6-DAI"];
    default:
      throw new Error("Trying to get supported targets from unsupported network");
  }
}

export default withApiHandler(
  async (req: NextApiRequest, res: NextApiResponse) => {
    const network = req.query.network;
    const account = req.body;

    if (req.method !== "POST")
      res.status(404).send({ message: "Only POST requests are supported for this endpoint." });
    if (!account || !ethers.utils.isAddress(account))
      return res.status(400).json({ message: "Missing account address or invalid account address" });

    switch (network) {
      case "eth-localhost":
        try {
          await mintTargets(network as SupportedNetworks, account);
          res.status(200).send("OK");
        } catch (e) {
          res.status(500).send({ message: `Error occurred while minting target: ${e.toString()}` });
        }
        break;
      default:
        res.status(404).json({ message: `Network ${network} not supported.` });
    }
  },
  { allowPost: true }
);

async function mintTargets(network: SupportedNetworks, account: string): Promise<void> {
  const nextTimestamp = accountCache[account];
  if (nextTimestamp && dayjs().unix() < nextTimestamp) {
    throw new Error(`Too soon: try again on ${dayjs.unix(nextTimestamp).format("DD MMM YYYY, HH:mm")}`);
  }

  const mnemonic = getMnemonic(network);
  if (!mnemonic) throw new Error(`Missing mnemonic for network ${network}`);
  const wallet = ethers.Wallet.fromMnemonic(mnemonic).connect(getProvider(network));
  const targets = getSupportedTargets(network);
  const targetAddresses = await Promise.all(targets.map((target) => findAddress(target, network)));

  for (const addr of targetAddresses) {
    if (!addr) throw new Error("Could not find address for target token");
    const contract = new ethers.Contract(addr, MINIMAL_TOKEN_ABI, wallet);
    await contract
      .mint(ethers.utils.getAddress(account), MINT_AMOUNT, { gasLimit: GAS_LIMIT })
      .then((tx) => tx.wait());
  }

  accountCache[account] = dayjs().add(24, "hour").unix();
}
