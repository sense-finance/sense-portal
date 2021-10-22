import { SupportedNetworks } from "../constants";

export default {
  [SupportedNetworks.ETH_MAINNET]: {
    cDAI: { address: "0x5d3a536E4D6DbD6114cc1Ead35777bAB948E3643", abiName: "cToken" },
  },

  [SupportedNetworks.ETH_KOVAN]: {
    cDAI: { address: "0xf0d0eb522cfa50b716b3b1604c4f0fa6f04376ad", abiName: "cToken" },
  },
};
