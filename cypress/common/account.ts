/// <reference types="cypress" />

import { formatAddress } from "@/lib/utils";

// Functions that interact with the account box on the top of the page
export function clickConnectAccountButton() {
  cy.get('[aria-label="connect wallet"]').click();
}

// Check that the address on the account modal is equal to the address provided
export function modalAddressEquals(address: string) {
  clickConnectAccountButton();
  cy.findByRole("dialog").within(async () => {
    cy.findByText(formatAddress(address)).should("exist");
  });
  cy.findByLabelText("close").click();
}
