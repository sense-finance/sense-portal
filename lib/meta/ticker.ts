export interface TickerMetadata {
  exp: RegExp;
  title: string;
  // The name of the icon file in public/images/tokens.
  icon: string;
  // The name of the project – MUST match the project's name on Defi Llama in order for rate fetching to work.
  project: string;
  yieldSource: string;
  // If used, then it must match the `poolMeta` field on Defi Llama in order for rate fetching to work.
  poolMeta?: string;
  // If used, then it must match the pool field on Defi Llama in order for rate fetching to work.
  poolId?: string;
  // Adds support for tokens with three icons.
  bgIcons?: string[];
  bottomIcon?: string;
}

export const tickerMeta: TickerMetadata[] = [
  {
    title: "aura-wstETH-rETH-sfrxETH",
    exp: /w-aurawstETH-(rETH)-sfrxETH-BPT-vault/i,
    icon: "aura",
    project: "aura",
    yieldSource: "Staking",
    bgIcons: ["stETH", "frxETH"],
    bottomIcon: "bal",
    poolId: "f426f5a1-e2cf-483a-a6d4-0b37726afb71",
  },
  {
    title: "Angle sanFRAX_EUR Wrapper",
    exp: /san(FRAX)_EUR/,
    icon: "angle",
    project: "angle",
    yieldSource: "Staking",
    bgIcons: ["agEUR"],
  },
  {
    title: "Junior USDC Best Yield",
    exp: /^idle(USDC)Junior4626/,
    icon: "idle",
    project: "idle",
    yieldSource: "Lending",
    poolMeta: "Best Yield",
  },
  {
    title: "IDLE Finance Junior Tranches",
    exp: /^BB_w(stETH)4626/,
    icon: "idle",
    project: "idle",
    yieldSource: "Tranches",
    poolMeta: "Junior Tranche",
  },
  {
    title: "Morpho-Aave",
    exp: /^ma([\w]+)/,
    icon: "morpho",
    project: "morpho-aave",
    yieldSource: "Lending",
  },
  {
    title: "Morpho-Compound",
    exp: /^mc([\w]+)/,
    icon: "morpho",
    project: "morpho-compound",
    yieldSource: "Lending",
  },
  { title: "Compound", exp: /^c([\w]+)/, icon: "comp", project: "compound", yieldSource: "Lending" },
  {
    title: "Tetranode's Locker",
    exp: /^f6-([\w]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  {
    title: "FeiRari (Fei DAO Pool)",
    exp: /^f8-([\w]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  {
    title: "Frax & Reflexer Stable Asset Pool",
    exp: /^f9-([\w]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  {
    title: "Olympus Pool Party",
    exp: /^f18-([\w]+)/,
    icon: "fuse",
    project: "fuse",
    yieldSource: "Lending",
  },
  { title: "LiDO", exp: /^(w?stETH)/, icon: "", project: "lido", yieldSource: "Staking" },
  {
    title: "Yearn Vault v2",
    exp: /^yv([\w]+)/,
    icon: "yfi",
    project: "yearn v2",
    yieldSource: "Hybrid",
  },
  { title: "Euler", exp: /^e([\w]+)/, icon: "euler", project: "euler", yieldSource: "Lending" },
];
