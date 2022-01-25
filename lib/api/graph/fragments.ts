export const SERIES_FRAGMENT = `fragment SeriesData on Serie {
  id
  target
  zero
  claim
  targetName
  underlying
  underlyingName
  adapter
  maturity
  decimals
  mscale
  issuanceFee
}`;

export const POOL_FRAGMENT = `fragment PoolData on Pool {
  poolId
  address
  decimals
}`;
