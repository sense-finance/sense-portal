/// <reference types="cypress" />

import { ethers } from "ethers";

export function visitPage(
  page: string,
  signer: ethers.Signer | null,
  options = {}
): Cypress.Chainable<Cypress.AUTWindow> {
  // @ts-ignore
  return cy.visit(`/eth-localhost${page}`, { signer, ...options });
}

export function augmentWindow(
  win: Cypress.AUTWindow,
  addressOverrides: Record<string, string>,
  abiOverrides: Record<string, string>
): void {
  // @ts-ignore
  win.__testAddressOverrides = addressOverrides;
  // @ts-ignore
  win.__testAbiOverrides = abiOverrides;
}
