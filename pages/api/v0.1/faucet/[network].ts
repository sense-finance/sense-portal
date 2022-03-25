import { NextApiRequest, NextApiResponse } from "next";
import withApiHandler from "@/lib/api/withApiHandler";
import { ethers } from "ethers";
import Redis from "ioredis";

import { findAddress, findAbi, getContractBuilder } from "@/lib/contracts";
import { getProvider, getVersion } from "@/lib/network";
import { SupportedNetworks, ONE_DAY_SECONDS } from "@/lib/constants";
import { dayjs } from "@/lib/dayjs";

const MINT_AMOUNT = ethers.BigNumber.from(5);
const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 5 });
const TOKENS = ["WBTC", "cWBTC", "cDAI", "DAI", "WETH", "cETH", "USDC", "cUSDC"];

function getSupportedTokens(network: SupportedNetworks) {
  switch (network) {
    case "eth-localhost":
    case "eth-goerli":
      return TOKENS;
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
      return res.status(400).json({ message: "Missing account address or invalid account address." });

    switch (network) {
      case "eth-localhost":
      case "eth-goerli":
        try {
          await mintTokens(network as SupportedNetworks, account);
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

async function mintTokens(network: SupportedNetworks, account: string): Promise<void> {
  const cacheKey = `faucet.${network}.${account}`;
  const _ts = await redis.get(cacheKey);
  const nextTimestamp = _ts !== null && Number.parseInt(_ts);
  if (nextTimestamp && dayjs().unix() < nextTimestamp) {
    throw new Error(`Too soon: try again on ${dayjs.unix(nextTimestamp).format("DD MMM YYYY, HH:mm")}`);
  }

  const mnemonic = process.env.MNEMONIC;
  if (!mnemonic) throw new Error(`Missing mnemonic for network ${network}`);
  const version = await getVersion(network);
  const [mmAddr, mmAbi] = await Promise.all([
    findAddress("MultiMint", network),
    findAbi("MultiMint", version),
  ]);

  let wallet = ethers.Wallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/0`).connect(getProvider(network));
  let multiMint = new ethers.Contract(mmAddr, mmAbi, wallet);
  const owner = await multiMint.owner();

  if (owner.toLowerCase() !== wallet.address.toLowerCase()) {
    wallet = ethers.Wallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/1`).connect(getProvider(network));
    multiMint = new ethers.Contract(mmAddr, mmAbi, wallet);
  }

  const tokenAbi = await findAbi("Token", version);
  const targets = getSupportedTokens(network);
  const targetAddresses = await Promise.all(targets.map((target) => findAddress(target, network)));
  const targetDecimals = await Promise.all(
    targetAddresses.map((addr) => new ethers.Contract(addr, tokenAbi, wallet).decimals())
  );
  const amounts = targetDecimals.map((decimals) => MINT_AMOUNT.mul(ethers.BigNumber.from(10).pow(decimals)));
  await multiMint.mint(targetAddresses, amounts, account);

  await redis.set(cacheKey, dayjs().add(24, "hour").unix().toString());
  await redis.expire(cacheKey, ONE_DAY_SECONDS);
}
