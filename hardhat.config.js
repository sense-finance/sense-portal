// @ts-nocheck

require("dotenv").config();

// You need to export an object to set up your config
// Go to https://hardhat.org/config/ to learn more
require("@nomiclabs/hardhat-ethers");
require("@nomiclabs/hardhat-web3");
require("hardhat-tracer");

module.exports = {
  networks: {
    hardhat: {
      forking: {
        url: `https://eth-mainnet.alchemyapi.io/v2/${process.env.ALCHEMY_KEY}`,
        blockNumber: 14605885,
        chainId: 31337,
      },
      accounts: {
        mnemonic: process.env.TEST_MNEMONIC || "test test test test test test test test test test test junk",
        accountsBalance: "10000000000000000000000000",
      },
      timeout: 2000000,
      // The following are needed for in-development contracts that haven't been pared down to fit in the block gas limit yet
      gas: 12000000,
      blockGasLimit: 0x1fffffffffffff,
      allowUnlimitedContractSize: true,
    },
  },
};
