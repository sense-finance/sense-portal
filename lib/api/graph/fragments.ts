export const SERIES_FRAGMENT = `fragment SeriesData on Serie {
  id
  target
  pt
  yt
  targetName
  underlying
  underlyingName
  adapter
  maturity
  issuance
  decimals
  mscale
  issuanceFee
  adapterMeta {
    id
    deployer
    number
    target
    verified
  }
}`;

export const POOL_FRAGMENT = `fragment PoolData on Pool {
  poolId
  address
  decimals
  impliedRate
  pTBalance
  targetBalance
  initScale
  underlyingVolume
  lpShareTotalSupply
  ts
}`;

export const RLV_FRAGMENT = `fragment RLVData on AutoRoller {
  id
  cooldown
  lastSettle
  targetDurationMonths
  isOnCooldown
}
`;
