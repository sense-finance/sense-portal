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
    deployer
    number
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

export const AUTOROLLER_FRAGMENT = `fragment AutoRollerData on AutoRoller {
  id
  cooldown
  lastSettle
  pool {
    ...PoolData
    series {
      ...SeriesData
    }
  }
}
${SERIES_FRAGMENT}
${POOL_FRAGMENT}
`;
