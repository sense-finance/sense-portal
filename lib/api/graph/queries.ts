import { SERIES_FRAGMENT, POOL_FRAGMENT, RLV_FRAGMENT } from "./fragments";

export const SERIES_QUERY = `query($maturity: Int) {
  series(where: { maturity_gt: $maturity }) {
    ...SeriesData
    pool {
      ...PoolData
    }
  }
}
${SERIES_FRAGMENT}
${POOL_FRAGMENT}
`;

export const SERIES_TARGET_QUERY = `query($maturity: Int, $targetName: String) {
  series(where: { maturity_gt: $maturity, targetName: $targetName }) {
    ...SeriesData
    pool {
      ...PoolData
    }
  }
}
${SERIES_FRAGMENT}
${POOL_FRAGMENT}
`;

export const POOL_QUERY = `query {
  pools {
    ...PoolData
    series {
      ...SeriesData
    }
    rlv: autoRoller {
      ...RLVData
      pool {
        ...PoolData
        series {
          ...SeriesData
        }
      }
    }
  }
}
${SERIES_FRAGMENT}
${POOL_FRAGMENT}
${RLV_FRAGMENT}
`;

export const POOL_BY_IDS_QUERY = `query($poolIds: String[]) {
  pools(where: { poolId_in: $poolIds }) {
    ...PoolData
    series {
      ...SeriesData
    }
  }
}
${SERIES_FRAGMENT}
${POOL_FRAGMENT}`;

export const POSITIONS_QUERY = `query($owner: String) {
ytpositions(where: {owner: $owner}) {
  series {
    ...SeriesData
    pool {
      ...PoolData
    }
  }
  kind
  collected
  hasTransfers
  sellPriceInUnderlying
  purchasePriceInUnderlying
  totalAmount
}
ptpositions(where: {owner: $owner}) {
  series {
    ...SeriesData
    pool {
      ...PoolData
    }
  }
  kind
  redeemed
  hasTransfers
  sellPriceInUnderlying
  purchasePriceInUnderlying
  totalAmount
}
lpsharePositions(where: {owner: $owner}) {
  series {
    ...SeriesData
    pool {
      ...PoolData
    }
  }
  kind
  hasTransfers
  sellPriceInUnderlying
  purchasePriceInUnderlying
  totalAmount
}
rlvPositions: autoRollerPositions(where: {owner: $owner}) {
  kind
  hasTransfers
  sellPriceInUnderlying
  purchasePriceInUnderlying
  rlv: autoRoller {
    ...RLVData
    pool {
      ...PoolData
      series {
        ...SeriesData
      }
    }
  }
}
activeSeries: series(where: { settler: null, sponsor: $owner }) {
  ...SeriesData
  settler
  reward
  adapterMeta {
    ...MetaData
  }
}
settledSeries: series(where: { settler_not: null, sponsor: $owner }) {
  ...SeriesData
  settler
  reward
  adapterMeta {
    ...MetaData
  }
}
}
fragment MetaData on AdapterMeta {
  id
  deployer
  number
  target
  number
  verified
  stake
  stakeSize
  stakeSymbol
  rlvs: autoRollers {
    id
  }
}
${RLV_FRAGMENT}
${SERIES_FRAGMENT}
${POOL_FRAGMENT}
`;

export const ADAPTERS_QUERY = `query {
  adapterMetas {
    id
    deployer
    number
    verified
    target
    targetName
    issuanceFee
    stake
    stakeSize
    stakeSymbol
    oracle
    minm
    maxm
    tilt
    level
    mode
    rlvs: autoRollers {
      ...RLVData
      pool {
        series {
          maturity
        }
      }
    }
  }
}
${RLV_FRAGMENT}
`;

export const CURRENT_BLOCK_QUERY = `
query CurrentBlock {
  _meta {
      block {
          number
      }
  }
}`;
