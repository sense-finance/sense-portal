import { ethers } from "ethers";
import BigNumber from "bignumber.js";

const ethersToBn = (ethersBigNumber?: ethers.BigNumber): BigNumber | undefined => {
  if (ethersBigNumber) return new BigNumber(ethersBigNumber.toString());
};

const bnToEthers = (bigNumber?: BigNumber): ethers.BigNumber | undefined => {
  if (bigNumber) return ethers.BigNumber.from(bigNumber.toString());
};

export { ethersToBn, bnToEthers };
