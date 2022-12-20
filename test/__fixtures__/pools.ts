import BigNumber from "bignumber.js";
import dayjs from "dayjs";

export const mockPools = [
  {
    poolId: "0x000b87c8a4c6cbcef7a2577e8aa0dc134c67c3d8000200000000000000000178",
    address: "0x000b87c8a4c6cbcef7a2577e8aa0dc134c67c3d8",
    decimals: 18,
    impliedRate: "2.9941411462931945",
    pTBalance: "0.0510459",
    targetBalance: "13343.56998421",
    initScale: "0.0225367089596664",
    underlyingVolume: "132.519898358670466163841445",
    lpShareTotalSupply: "404.18847106429654163",
    ts: "0.00000000316231532",
    series: {
      id: "0x7923c555df05c284916d20dd6a73e721cd010053-1656633600",
      target: "0x39aa39c021dfbae8fac545936693ac917d5e7563",
      pt: "0x003d32a8c728ed4d452fd06c07491d87a723a9c9",
      yt: "0x48c4891294be2333a7f9b68ffee6320317ea2c36",
      targetName: "cUSDC",
      underlying: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      underlyingName: "USDC",
      adapter: "0x7923c555df05c284916d20dd6a73e721cd010053",
      maturity: 1656633600,
      issuance: 0,
      decimals: 8,
      mscale: "866344807",
      issuanceFee: "0.0025",
      adapterMeta: { deployer: "0x59a181710f926eae6fddfbf27a14259e8dd00ca2", number: "3" },
    },
    autoRoller: null,
  },
].map((pool) => ({
  ...pool,
  ptBalance: new BigNumber(pool.pTBalance),
  impliedRate: new BigNumber(pool.impliedRate),
  targetBalance: new BigNumber(pool.targetBalance),
  initScale: new BigNumber(pool.initScale),
  underlyingVolume: new BigNumber(pool.underlyingVolume),
  lpShareTotalSupply: new BigNumber(pool.lpShareTotalSupply),
  ts: new BigNumber(pool.ts),
  series: {
    ...pool.series,
    mscale: new BigNumber(pool.series.mscale),
    issuanceFee: new BigNumber(pool.series.issuanceFee),
    maturity: dayjs(pool.series.maturity),
  },
}));
