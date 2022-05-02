/// <reference types="cypress" />

import { ethers } from "ethers";
import invariant from "tiny-invariant";

export function visitPage(page: string, signer: ethers.Signer | null): Cypress.Chainable<Cypress.AUTWindow> {
  // @ts-ignore
  return cy.visit(`${page}/eth-localhost`, { signer });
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
  const provider = new ethers.providers.JsonRpcProvider(`http://localhost:8545/`);

  const MNEMONIC = Cypress.env("TEST_MNEMONIC");
  invariant(typeof MNEMONIC === "string", "TEST_MNEMONIC must be set");
  const wallet = ethers.Wallet.fromMnemonic(MNEMONIC, `m/44'/60'/0'/0/${index}`);

  return wallet.connect(provider);
}
