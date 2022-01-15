export interface TickerMetadata {
  exp: RegExp;
  title: string;
  // The name of the icon file in public/images/tokens.
  icon: string;
}

const metadata: TickerMetadata[] = [
  { title: "Compound", exp: /^c([A-Z]+)/, icon: "comp" },
  { title: "Tetranode's Locker", exp: /^f6-([A-Z]+)/, icon: "fuse" },
  { title: "FeiRari (Fei DAO Pool)", exp: /^f8-([A-Z]+)/, icon: "fuse" },
  { title: "Frax & Reflexer Stable Asset Pool", exp: /^f9-([A-Z]+)/, icon: "fuse" },
  { title: "Olympus Pool Party", exp: /^f18-([A-Z]+)/, icon: "fuse" },
  { title: "LiDO", exp: /^(stETH)/, icon: "steth" },
  { title: "Yearn Vault v2", exp: /^yv([A-Z]+)/, icon: "yfi" },
];

export default metadata;
