import { providers } from "ethers";

import { getNetwork, getProvider } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";

interface Block {
  timestamp: number;
  number: number;
}

const BLOCK_DISTANCE_THRESHOLD = 5;
class BlockFinder {
  // A cache mapping block number to block timestamp (in second
  blockCache: { [blockNum: number]: Block } = {};
  latestBlockNum: number;
  provider: providers.Provider;

  constructor(network: SupportedNetworks) {
    this.provider = getProvider(network);
  }

  private async getBlock(blockTag: number | "latest") {
    const cached = blockTag !== "latest" && this.blockCache[blockTag];
    const block = cached || (await this.provider.getBlock(blockTag));
    if (blockTag === "latest") this.latestBlockNum = block.number;
    if (!cached) this.blockCache[block.number] = { timestamp: block.timestamp, number: block.number };
    return block;
  }

  private async getNearestBlock(timestampSecs: number, initialBlock: Block): Promise<Block> {
    const diff = initialBlock.timestamp - timestampSecs;
    if (diff === 0) return initialBlock;
    const blockTime =
      (this.blockCache[this.latestBlockNum].timestamp - this.blockCache[1].timestamp) / this.latestBlockNum;
    const blockDistance = Math.abs(Math.floor(diff / blockTime));
    const initialBlockIsBefore = Math.sign(diff) < 0;
    const stepSize = blockDistance < BLOCK_DISTANCE_THRESHOLD ? 1 : blockDistance;
    const _dist = initialBlockIsBefore ? stepSize : -stepSize;
    const newBlock = await this.getBlock(initialBlock.number + _dist);
    const newDiff = newBlock.timestamp - timestampSecs;
    if (stepSize === 1 && (newDiff === 0 || Math.sign(newDiff) !== Math.sign(diff))) {
      return newBlock;
    } else {
      return this.getNearestBlock(timestampSecs, newBlock);
    }
  }

  async getNearestBlockAfterTimestamp(timestampSecs: number): Promise<Block> {
    const firstBlock = await this.getBlock(1);
    if (firstBlock.timestamp > timestampSecs) return firstBlock;
    const latestBlock = await this.getBlock("latest");
    if (timestampSecs >= latestBlock.timestamp) return this.blockCache[latestBlock.number];
    const avgBlockTime = (latestBlock.timestamp - firstBlock.timestamp) / latestBlock.number;
    const approxBlocksAgo = Math.round((latestBlock.timestamp - timestampSecs) / avgBlockTime);
    const expectedBlockNum = latestBlock.number - approxBlocksAgo;
    const block = await this.getBlock(expectedBlockNum);
    return this.getNearestBlock(timestampSecs, block);
  }
}

let finder: BlockFinder;
export function getBlockFinder(): BlockFinder {
  if (!finder) {
    finder = new BlockFinder(getNetwork());
  }
  return finder;
}

export async function generateCloseDeadline(): Promise<number> {
  const provider = getProvider(getNetwork());
  const block = await provider.getBlock("latest");
  const deadline = block.timestamp + 60 * 1000; // 60 seconds from now

  return deadline;
}
