/// <reference types="cypress" />

import { closeModal } from ".";

// Functions that interact with the account box on the top of the page
export function clickConnectAccountButton() {
  cy.get('[aria-label="Connect wallet"]').click();
}

// Check that the address on the account modal is equal to this text
export function modalAddressEquals(address: string | RegExp) {
  // Open modal
  clickConnectAccountButton();

  cy.get('[data-testid="current-wallet"]').contains(address);

  closeModal();
}
