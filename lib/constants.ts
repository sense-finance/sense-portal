export enum SupportedNetworks {
  ETH_MAINNET = 'eth-mainnet',
  ETH_KOVAN = 'eth-kovan',
  ETH_TESTCHAIN = 'eth-testchain',
}

export enum ColorModes {
  DEFAULT = 'default',
  DARK = 'dark',
  DEEP = 'deep',
}

export enum SupportedAssets {
  cDai = 'cDai',
}

export const DEFAULT_NETWORK = SupportedNetworks.ETH_MAINNET;

export const ETHERSCAN_PREFIXES = {
  [SupportedNetworks.ETH_MAINNET]: '',
  [SupportedNetworks.ETH_KOVAN]: 'kovan.',
};
