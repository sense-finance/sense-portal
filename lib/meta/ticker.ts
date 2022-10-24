export interface TickerMetadata {
  exp: RegExp;
  title: string;
  // The name of the icon file in public/images/tokens.
  icon: string;
  protocol: string;
  yieldSource: string;
}

const metadata: TickerMetadata[] = [
  {
    title: "Morpho-Aave",
    exp: /^ma([A-Z|1-9|s]+)/,
    icon: "morpho",
    protocol: "Morpho",
    yieldSource: "Lending",
  },
  {
    title: "Morpho-Compound",
    exp: /^mc([A-Z|1-9|s]+)/,
    icon: "morpho",
    protocol: "Morpho",
    yieldSource: "Lending",
  },
  { title: "Compound", exp: /^c([A-Z|1-9]+)/, icon: "comp", protocol: "Compound", yieldSource: "Lending" },
  {
    title: "Tetranode's Locker",
    exp: /^f6-([A-Z|1-9|s]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "FeiRari (Fei DAO Pool)",
    exp: /^f8-([A-Z|1-9]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "Frax & Reflexer Stable Asset Pool",
    exp: /^f9-([A-Z|1-9]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "Olympus Pool Party",
    exp: /^f18-([A-Z|1-9|s]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  { title: "LiDO", exp: /^(w?stETH)/, icon: "", protocol: "Lido", yieldSource: "Staking" },
  {
    title: "Yearn Vault v2",
    exp: /^yv([A-Z|1-9]+)/,
    icon: "yfi",
    protocol: "Yearn V2",
    yieldSource: "Hybrid",
  },
  { title: "Euler", exp: /^e([A-Z|1-9|oS]+)/, icon: "euler", protocol: "Euler", yieldSource: "Lending" },
];

export default metadata;
