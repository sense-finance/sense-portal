export default {
  Fuse: {
    yieldSource: "Lending",
    description: [
      "Fuse is an open, algorithmic money market protocol built on Ethereum that enables users to borrow or lend from a pool of assets. Fuse takes a permissive approach, allowing its users to instantly create a borrowing/lending pool for any Ethereum asset without permission. The risk parameters are unique to each pool, and therefore pool liquidity and risk is isolated.",
      "When users supply assets to a Fuse pool (using dapptools, for example), they receive fTokens. Representing a share of lending activity in a particular market, fTokens can be redeemed for their underlying assets at any time. As interest is accrued, the fToken <> Underlying exchange rate increases, thereby allowing users to capture interest at the time of redemption.",
    ],
    link: "https://docs.rari.capital/fuse/",
  },
  Compound: {
    yieldSource: "Lending",
    description: [
      "Compound is an algorithmic money market protocol built on Ethereum that enables users to borrow or lend from a pool of assets. Rather than interest rates being set by individuals, they are determined algorithmically based on the amount of assets borrowed & lent as well as other protective protocol parameters.",
      "When users supply assets to a Compound market, they receive cTokens. Representing a share of lending activity in a particular market, cTokens can be redeemed for their underlying assets at any time. As interest is accrued, the cToken <> Underlying exchange rate increases, thereby allowing users to capture interest at the time of redemption.",
    ],
    link: "https://compound.finance/docs/",
  },
  ["Yearn V2"]: {
    yieldSource: "Hybrid",
    description: [
      "Similar to Yearn Earn, Yearn Vaults allow users to deposit a range of tokens which are pooled and automatically allocated to optimize returns.",
      "However, rather than simply allocating the tokens to a limited range of lending protocols, Yearn Vaults deploy the funds to more complex (and somewhat riskier) strategies.",
      "This can involve extra steps, such as using the funds to borrow collateral or allocating the funds to a less-established DeFi protocol.",
    ],
    link: "https://docs.yearn.finance/yearn-finance/yvaults/overview/",
  },
  Lido: {
    yieldSource: "Staking",
    description: [
      "stETH is an ETH2.0 staking derivative token that represents staked ether in Lido's staking pool. stETH is minted upon deposit and burned when redeemed. stETH token balances are pegged 1:1 to ETH that is staked by Lido. stETH token’s balances are updated when the oracle reports change in total stake every day. Therefore, a stETH position combines the value of initial deposit + staking rewards.",
      "There are numerous hurdles for individual ETH stakers, so stETH provides a convenient avenue for gaining exposure to ETH2.0 staking yields.",
    ],
    link: "https://help.lido.fi/en/articles/5230610-what-is-steth/",
  },
};
