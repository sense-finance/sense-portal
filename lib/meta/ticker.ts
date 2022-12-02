export interface TickerMetadata {
  exp: RegExp;
  title: string;
  // The name of the icon file in public/images/tokens.
  icon: string;
  // The name of the project – expected to match up with how it shows up in Defi Llama's yields api.
  project: string;
  yieldSource: string;
}

export const tickerMeta: TickerMetadata[] = [
  {
    title: "Morpho-Aave",
    exp: /^ma([A-Z|1-9|s]+)/,
    icon: "morpho",
    project: "morpho-aave",
    yieldSource: "Lending",
  },
  {
    title: "Morpho-Compound",
    exp: /^mc([A-Z|1-9|s]+)/,
    icon: "morpho",
    project: "morpho-compound",
    yieldSource: "Lending",
  },
  { title: "Compound", exp: /^c([A-Z|1-9]+)/, icon: "comp", project: "compound", yieldSource: "Lending" },
  {
    title: "Tetranode's Locker",
    exp: /^f6-([A-Z|1-9|s]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  {
    title: "FeiRari (Fei DAO Pool)",
    exp: /^f8-([A-Z|1-9]+)/,
    icon: "fuse",
    project: "Fuse",
    yieldSource: "Lending",
  },
  {
    title: "Frax & Reflexer Stable Asset Pool",
    exp: /^f9-([A-Z|1-9]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  {
    title: "Olympus Pool Party",
    exp: /^f18-([A-Z|1-9|s]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  { title: "LiDO", exp: /^(w?stETH)/, icon: "", project: "lido", yieldSource: "Staking" },
  {
    title: "Yearn Vault v2",
    exp: /^yv([A-Z|1-9]+)/,
    icon: "yfi",
    project: "yearn v2",
    yieldSource: "Hybrid",
  },
  { title: "Euler", exp: /^e([A-Z|1-9|oS]+)/, icon: "euler", project: "Euler", yieldSource: "Lending" },
];
