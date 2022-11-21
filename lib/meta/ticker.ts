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
    exp: /^ma([\w-]+)/,
    icon: "morpho",
    protocol: "Morpho",
    yieldSource: "Lending",
  },
  {
    title: "Morpho-Compound",
    exp: /^mc([\w-]+)/,
    icon: "morpho",
    protocol: "Morpho",
    yieldSource: "Lending",
  },
  { title: "Compound", exp: /^c([\w-]+)/, icon: "comp", protocol: "Compound", yieldSource: "Lending" },
  {
    title: "Tetranode's Locker",
    exp: /^f6-([\w-]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "FeiRari (Fei DAO Pool)",
    exp: /^f8-([\w-]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "Frax & Reflexer Stable Asset Pool",
    exp: /^f9-([\w-]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "Olympus Pool Party",
    exp: /^f18-([\w-]+)/,
    icon: "fuse",
    protocol: "Fuse",
    yieldSource: "Lending",
  },
  { title: "LiDO", exp: /^(w?stETH)/, icon: "", protocol: "Lido", yieldSource: "Staking" },
  {
    title: "Yearn Vault v2",
    exp: /^yv([\w-]+)/,
    icon: "yfi",
    protocol: "Yearn V2",
    yieldSource: "Hybrid",
  },
  { title: "Euler", exp: /^e([\w-]+)/, icon: "euler", protocol: "Euler", yieldSource: "Lending" },
];

export default metadata;
