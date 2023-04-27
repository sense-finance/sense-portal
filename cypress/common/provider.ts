/// <reference types="cypress" />

import { ethers } from "ethers";
import invariant from "tiny-invariant";
import { SupportedNetworks } from "../../lib/constants";
import { getProvider } from "../../lib/network";

export function getSigner(index: number): ethers.Signer {
  const provider = getTestnetProvider();

  const MNEMONIC = Cypress.env("TEST_MNEMONIC");
  invariant(typeof MNEMONIC === "string", "TEST_MNEMONIC must be set");
  const wallet = ethers.Wallet.fromMnemonic(MNEMONIC, `m/44'/60'/0'/0/${index}`);

  return wallet.connect(provider);
}

export async function impersonateSigner(address: string): Promise<ethers.Signer> {
  await startImpersonation(address);
  return getTestnetProvider().getSigner(address);
}

let cachedProvider: ethers.providers.JsonRpcProvider | null = null;
export function getTestnetProvider(): ethers.providers.JsonRpcProvider {
  if (cachedProvider) {
    return cachedProvider;
  } else {
    cachedProvider = new ethers.providers.JsonRpcProvider(`http://localhost:8545/`);
    return cachedProvider;
  }
}

// Fork localhost network to the given block
export function forkNetwork(block: string | number): Promise<unknown> {
  const provider = getTestnetProvider();
  return provider.send("hardhat_reset", [
    {
      forking: {
        jsonRpcUrl: `https://eth-mainnet.alchemyapi.io/v2/${Cypress.env("ALCHEMY_KEY")}`,
        blockNumber: block,
      },
    },
  ]);
}

export async function forkToLatestBlock(): Promise<unknown> {
  const provider = getProvider(SupportedNetworks.ETH_MAINNET);
  const block = await provider.getBlock("latest");
  const testnetProvider = getTestnetProvider();
  return testnetProvider.send("hardhat_reset", [
    {
      forking: {
        jsonRpcUrl: `https://eth-mainnet.alchemyapi.io/v2/${Cypress.env("ALCHEMY_KEY")}`,
        blockNumber: block.number - 20,
      },
    },
  ]);
}

export function startImpersonation(address: string): Promise<unknown> {
  const provider = getTestnetProvider();
  return provider.send("hardhat_impersonateAccount", [address]);
}

export function stopImpersonation(address: string): Promise<unknown> {
  const provider = getTestnetProvider();
  return provider.send("hardhat_stopImpersonatingAccount", [address]);
}

export async function setTimestamp(timestamp: string): Promise<unknown> {
  const ts = ethers.BigNumber.from(timestamp).toHexString();
  const provider = getTestnetProvider();
  return provider.send("evm_mine", [ts]);
}
