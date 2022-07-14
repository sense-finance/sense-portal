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
  decimals
  mscale
  issuanceFee
  adapterMeta {
    deployer
    number
  }
}`;

export const POOL_FRAGMENT = `fragment PoolData on Pool {
  poolId
  address
  decimals
}`;
