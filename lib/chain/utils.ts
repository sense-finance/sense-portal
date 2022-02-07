import { providers } from "ethers";

import { getProvider } from "@/lib/network";
import { SupportedNetworks } from "@/lib/constants";

interface Block {
  timestamp: number;
  number: number;
}

const BLOCK_DISTANCE_THRESHOLD = 5;
class BlockFinder {
  // A cache mapping block number to block timestamp (in second
  blockCache: { [blockNum: number]: Block } = {};
  latestBlockNum = 1;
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

  private async getBetterBlock(timestampSecs: number, initialBlock: Block): Promise<Block> {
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
      return this.getBetterBlock(timestampSecs, newBlock);
    }
  }

  async getNearestBlockAfterTimestamp(timestampSecs: number): Promise<Block> {
    const firstBlock = await this.getBlock(1);
    if (firstBlock.timestamp > timestampSecs) return firstBlock;
    const latestBlock = await this.getBlock("latest");
    if (timestampSecs >= latestBlock.timestamp) return this.blockCache[latestBlock.timestamp];
    const avgBlockTime = (latestBlock.timestamp - firstBlock.timestamp) / latestBlock.number;
    const approxBlocksAgo = Math.round((latestBlock.timestamp - timestampSecs) / avgBlockTime);
    const expectedBlockNum = latestBlock.number - approxBlocksAgo;
    const block = await this.getBlock(expectedBlockNum);
    return this.getBetterBlock(timestampSecs, block);
  }
}

const blockFinderCache: Map<SupportedNetworks, BlockFinder> = new Map();
export function getBlockFinder(network: SupportedNetworks): BlockFinder {
  let finder = blockFinderCache.get(network);
  if (!finder) {
    finder = new BlockFinder(network);
    blockFinderCache.set(network, finder);
  }
  return finder;
}
