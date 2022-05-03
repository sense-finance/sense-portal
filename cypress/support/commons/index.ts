/// <reference types="cypress" />

import { ethers } from "ethers";
import invariant from "tiny-invariant";

export function visitPage(
  page: string,
  signer: ethers.Signer | null,
  options = {}
): Cypress.Chainable<Cypress.AUTWindow> {
  // @ts-ignore
  return cy.visit(`/eth-localhost/${page}`, { signer, ...options });
}

export function clickElement(selector: string) {
  cy.get(selector).click();
}

export function closeModal() {
  cy.findByLabelText("close").click();
}

// Fork localhost network to the given block
export function forkNetwork(block) {
  cy.exec(`npx hardhat fork --network localhost --block ${block}`);
}

export function getSigner(index: number): ethers.Signer {
  const provider = getTestnetProvider();

  const MNEMONIC = Cypress.env("TEST_MNEMONIC");
  invariant(typeof MNEMONIC === "string", "TEST_MNEMONIC must be set");
  const wallet = ethers.Wallet.fromMnemonic(MNEMONIC, `m/44'/60'/0'/0/${index}`);

  return wallet.connect(provider);
}

export function getTestnetProvider(): ethers.providers.JsonRpcProvider {
  return new ethers.providers.JsonRpcProvider(`http://localhost:8545/`);
}

export function startImpersonation(
  provider: ethers.providers.JsonRpcProvider,
  address: string
): Promise<any> {
  return provider.send("hardhat_impersonateAccount", [address]);
}

export function stopImpersonation(provider: ethers.providers.JsonRpcProvider, address: string): Promise<any> {
  return provider.send("hardhat_stopImpersonatingAccount", [address]);
}
